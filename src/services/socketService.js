const { Conversation, Message } = require('../models/Chat');
const socketAuth = require('../middleware/socketAuth');

/**
 * Configuration et gestion des événements Socket.IO pour le chat
 */
const configureSocket = (io) => {
  // Middleware d'authentification
  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(`Utilisateur connecté: ${socket.user.name} (${socket.user._id})`);

    // Joindre automatiquement les salles utilisateur pour les notifications
    try {
      socket.join(`user_${socket.user._id}`); // compat avec notificationService.publishNotification
      socket.join(`user_${socket.user._id}_notifications`); // compat avec subscribe_notifications
    } catch (e) {
      // noop
    }

    // Rejoindre les salles des conversations de l'utilisateur
    socket.on('join_conversations', async () => {
      try {
        const conversations = await Conversation.find({
          'participants.user': socket.user._id,
          'participants.isActive': true
        }).select('_id');

        conversations.forEach(conv => {
          socket.join(`conversation_${conv._id}`);
        });

        socket.emit('conversations_joined', {
          count: conversations.length
        });
      } catch (error) {
        console.error('Erreur lors de la jointure des conversations:', error);
        socket.emit('error', { message: 'Erreur lors de la connexion aux conversations' });
      }
    });

    // Rejoindre une conversation spécifique
    socket.on('join_conversation', async (conversationId) => {
      try {
        const conversation = await Conversation.findOne({
          _id: conversationId,
          'participants.user': socket.user._id,
          'participants.isActive': true
        });

        if (conversation) {
          socket.join(`conversation_${conversationId}`);
          
          // Marquer l'utilisateur comme en ligne dans cette conversation
          await conversation.markAsRead(socket.user._id);
          
          // Notifier les autres participants que l'utilisateur est en ligne
          socket.to(`conversation_${conversationId}`).emit('user_online', {
            userId: socket.user._id,
            userName: socket.user.name,
            conversationId
          });

          socket.emit('conversation_joined', { conversationId });
        } else {
          socket.emit('error', { message: 'Conversation non trouvée ou accès refusé' });
        }
      } catch (error) {
        console.error('Erreur lors de la jointure de conversation:', error);
        socket.emit('error', { message: 'Erreur lors de la connexion à la conversation' });
      }
    });

    // Quitter une conversation
    socket.on('leave_conversation', (conversationId) => {
      socket.leave(`conversation_${conversationId}`);
      
      // Notifier les autres participants que l'utilisateur est hors ligne
      socket.to(`conversation_${conversationId}`).emit('user_offline', {
        userId: socket.user._id,
        userName: socket.user.name,
        conversationId
      });
    });

    // Envoyer un message
    socket.on('send_message', async (data) => {
      try {
        const { conversationId, content, messageType = 'text', replyTo } = data;

        // Vérifier l'accès à la conversation
        const conversation = await Conversation.findOne({
          _id: conversationId,
          'participants.user': socket.user._id,
          'participants.isActive': true
        });

        if (!conversation) {
          socket.emit('error', { message: 'Conversation non trouvée ou accès refusé' });
          return;
        }

        // Créer le message
        const message = new Message({
          conversation: conversationId,
          sender: socket.user._id,
          content,
          messageType,
          replyTo,
          status: 'sent'
        });

        await message.save();
        await message.populate('sender', 'name avatar role');

        // Émettre le message à tous les participants de la conversation
        io.to(`conversation_${conversationId}`).emit('new_message', {
          message,
          conversationId
        });

        // Confirmer l'envoi à l'expéditeur
        socket.emit('message_sent', {
          messageId: message._id,
          conversationId
        });

      } catch (error) {
        console.error('Erreur lors de l\'envoi du message:', error);
        socket.emit('error', { message: 'Erreur lors de l\'envoi du message' });
      }
    });

    // Marquer un message comme lu
    socket.on('mark_message_read', async (data) => {
      try {
        const { messageId, conversationId } = data;

        const message = await Message.findById(messageId);
        if (message) {
          await message.markAsRead(socket.user._id);

          // Notifier l'expéditeur que le message a été lu
          socket.to(`conversation_${conversationId}`).emit('message_read', {
            messageId,
            readBy: socket.user._id,
            readAt: new Date()
          });
        }
      } catch (error) {
        console.error('Erreur lors du marquage du message:', error);
      }
    });

    // Indicateur de frappe
    socket.on('typing_start', (data) => {
      const { conversationId } = data;
      socket.to(`conversation_${conversationId}`).emit('user_typing', {
        userId: socket.user._id,
        userName: socket.user.name,
        conversationId
      });
    });

    socket.on('typing_stop', (data) => {
      const { conversationId } = data;
      socket.to(`conversation_${conversationId}`).emit('user_stop_typing', {
        userId: socket.user._id,
        conversationId
      });
    });

    // Ajouter une réaction
    socket.on('add_reaction', async (data) => {
      try {
        const { messageId, emoji, conversationId } = data;

        const message = await Message.findById(messageId);
        if (message) {
          await message.addReaction(socket.user._id, emoji);

          // Émettre la réaction à tous les participants
          io.to(`conversation_${conversationId}`).emit('message_reaction', {
            messageId,
            userId: socket.user._id,
            userName: socket.user.name,
            emoji,
            action: 'add'
          });
        }
      } catch (error) {
        console.error('Erreur lors de l\'ajout de réaction:', error);
        socket.emit('error', { message: 'Erreur lors de l\'ajout de la réaction' });
      }
    });

    // Supprimer une réaction
    socket.on('remove_reaction', async (data) => {
      try {
        const { messageId, conversationId } = data;

        const message = await Message.findById(messageId);
        if (message) {
          await message.removeReaction(socket.user._id);

          // Émettre la suppression de réaction
          io.to(`conversation_${conversationId}`).emit('message_reaction', {
            messageId,
            userId: socket.user._id,
            action: 'remove'
          });
        }
      } catch (error) {
        console.error('Erreur lors de la suppression de réaction:', error);
        socket.emit('error', { message: 'Erreur lors de la suppression de la réaction' });
      }
    });

    // Gestion des notifications en temps réel
    socket.on('subscribe_notifications', () => {
      socket.join(`user_${socket.user._id}_notifications`);
    });

    socket.on('unsubscribe_notifications', () => {
      socket.leave(`user_${socket.user._id}_notifications`);
    });

    // Déconnexion
    socket.on('disconnect', async () => {
      console.log(`Utilisateur déconnecté: ${socket.user.name} (${socket.user._id})`);

      // Mettre à jour le statut hors ligne dans toutes les conversations
      try {
        const conversations = await Conversation.find({
          'participants.user': socket.user._id,
          'participants.isActive': true
        });

        conversations.forEach(conv => {
          socket.to(`conversation_${conv._id}`).emit('user_offline', {
            userId: socket.user._id,
            userName: socket.user.name,
            conversationId: conv._id
          });
        });
      } catch (error) {
        console.error('Erreur lors de la déconnexion:', error);
      }
    });

    // Gestion des erreurs
    socket.on('error', (error) => {
      console.error('Erreur Socket.IO:', error);
    });
  });

  return io;
};

/**
 * Envoyer une notification à un utilisateur spécifique
 */
const sendNotificationToUser = (io, userId, notification) => {
  io.to(`user_${userId}_notifications`).emit('notification', notification);
};

/**
 * Envoyer un message système à une conversation
 */
const sendSystemMessage = async (io, conversationId, content, messageType = 'system') => {
  try {
    const message = new Message({
      conversation: conversationId,
      sender: null, // Message système
      content,
      messageType,
      status: 'delivered'
    });

    await message.save();

    io.to(`conversation_${conversationId}`).emit('new_message', {
      message,
      conversationId
    });

    return message;
  } catch (error) {
    console.error('Erreur lors de l\'envoi du message système:', error);
    throw error;
  }
};

module.exports = {
  configureSocket,
  sendNotificationToUser,
  sendSystemMessage
};
