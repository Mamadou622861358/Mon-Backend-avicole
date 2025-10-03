const { Conversation, Message } = require('../models/Chat');
const User = require('../models/User');
const { validationResult } = require('express-validator');

/**
 * Obtenir toutes les conversations d'un utilisateur
 * @route GET /api/chat/conversations
 * @access Privé
 */
const getConversations = async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;
    const userId = req.user._id;

    const filter = {
      'participants.user': userId,
      'participants.isActive': true
    };

    if (type) {
      filter.type = type;
    }

    const conversations = await Conversation.find(filter)
      .populate('participants.user', 'name email avatar role')
      .populate('lastMessage.sender', 'name avatar')
      .sort({ updatedAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Conversation.countDocuments(filter);

    res.json({
      success: true,
      data: {
        conversations,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la récupération des conversations'
    });
  }
};

/**
 * Créer une nouvelle conversation
 * @route POST /api/chat/conversations
 * @access Privé
 */
const createConversation = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { participants, type, title } = req.body;
    const userId = req.user._id;

    // Vérifier que tous les participants existent
    const participantUsers = await User.find({
      '_id': { $in: participants.map(p => p.user) }
    });

    if (participantUsers.length !== participants.length) {
      return res.status(400).json({
        success: false,
        message: 'Un ou plusieurs participants sont invalides'
      });
    }

    // Ajouter l'utilisateur actuel s'il n'est pas dans la liste
    const currentUserInList = participants.find(p => p.user.toString() === userId.toString());
    if (!currentUserInList) {
      participants.push({
        user: userId,
        role: req.user.role
      });
    }

    const conversation = new Conversation({
      participants,
      type,
      title,
      status: 'active'
    });

    await conversation.save();
    await conversation.populate('participants.user', 'name email avatar role');

    // Créer un message de bienvenue automatique
    if (type === 'support') {
      await Message.createAutoReply(conversation._id, 'welcome');
    }

    res.status(201).json({
      success: true,
      data: conversation
    });
  } catch (error) {
    console.error('Erreur lors de la création de la conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la création de la conversation'
    });
  }
};

/**
 * Obtenir les messages d'une conversation
 * @route GET /api/chat/conversations/:id/messages
 * @access Privé
 */
const getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const userId = req.user._id;

    // Vérifier que l'utilisateur fait partie de la conversation
    const conversation = await Conversation.findOne({
      _id: id,
      'participants.user': userId,
      'participants.isActive': true
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation non trouvée'
      });
    }

    const messages = await Message.find({
      conversation: id,
      isDeleted: false
    })
      .populate('sender', 'name avatar role')
      .populate('replyTo', 'content sender')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Message.countDocuments({
      conversation: id,
      isDeleted: false
    });

    // Marquer les messages comme lus
    await Message.updateMany(
      {
        conversation: id,
        sender: { $ne: userId },
        'readBy.user': { $ne: userId }
      },
      {
        $push: {
          readBy: {
            user: userId,
            readAt: new Date()
          }
        },
        status: 'read'
      }
    );

    // Mettre à jour lastSeen de l'utilisateur
    await conversation.markAsRead(userId);

    res.json({
      success: true,
      data: {
        messages: messages.reverse(), // Inverser pour avoir les plus anciens en premier
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des messages:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la récupération des messages'
    });
  }
};

/**
 * Envoyer un message
 * @route POST /api/chat/conversations/:id/messages
 * @access Privé
 */
const sendMessage = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { content, messageType = 'text', replyTo } = req.body;
    const userId = req.user._id;

    // Vérifier que l'utilisateur fait partie de la conversation
    const conversation = await Conversation.findOne({
      _id: id,
      'participants.user': userId,
      'participants.isActive': true
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation non trouvée'
      });
    }

    // Gérer les fichiers attachés
    let attachments = [];
    if (req.files && req.files.length > 0) {
      attachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        url: `/uploads/chat/${file.filename}`
      }));
    }

    const message = new Message({
      conversation: id,
      sender: userId,
      content,
      messageType,
      replyTo,
      attachments,
      status: 'sent'
    });

    await message.save();
    await message.populate('sender', 'name avatar role');

    // Émettre le message via Socket.IO si disponible
    if (req.io) {
      req.io.to(`conversation_${id}`).emit('new_message', {
        message,
        conversation: id
      });
    }

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    console.error('Erreur lors de l\'envoi du message:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de l\'envoi du message'
    });
  }
};

/**
 * Marquer un message comme lu
 * @route PUT /api/chat/messages/:id/read
 * @access Privé
 */
const markMessageAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message non trouvé'
      });
    }

    await message.markAsRead(userId);

    res.json({
      success: true,
      message: 'Message marqué comme lu'
    });
  } catch (error) {
    console.error('Erreur lors du marquage du message:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors du marquage du message'
    });
  }
};

/**
 * Ajouter une réaction à un message
 * @route POST /api/chat/messages/:id/reactions
 * @access Privé
 */
const addReaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;

    if (!emoji) {
      return res.status(400).json({
        success: false,
        message: 'Emoji requis'
      });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message non trouvé'
      });
    }

    await message.addReaction(userId, emoji);

    // Émettre la réaction via Socket.IO
    if (req.io) {
      req.io.to(`conversation_${message.conversation}`).emit('message_reaction', {
        messageId: id,
        userId,
        emoji,
        action: 'add'
      });
    }

    res.json({
      success: true,
      message: 'Réaction ajoutée'
    });
  } catch (error) {
    console.error('Erreur lors de l\'ajout de la réaction:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de l\'ajout de la réaction'
    });
  }
};

/**
 * Supprimer une réaction d'un message
 * @route DELETE /api/chat/messages/:id/reactions
 * @access Privé
 */
const removeReaction = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message non trouvé'
      });
    }

    await message.removeReaction(userId);

    // Émettre la suppression de réaction via Socket.IO
    if (req.io) {
      req.io.to(`conversation_${message.conversation}`).emit('message_reaction', {
        messageId: id,
        userId,
        action: 'remove'
      });
    }

    res.json({
      success: true,
      message: 'Réaction supprimée'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression de la réaction:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la suppression de la réaction'
    });
  }
};

/**
 * Fermer une conversation
 * @route PUT /api/chat/conversations/:id/close
 * @access Privé
 */
const closeConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const conversation = await Conversation.findOne({
      _id: id,
      'participants.user': userId
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation non trouvée'
      });
    }

    // Seuls les admins peuvent fermer les conversations de support
    if (conversation.type === 'support' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à fermer cette conversation'
      });
    }

    conversation.status = 'closed';
    await conversation.save();

    // Créer un message système
    const systemMessage = new Message({
      conversation: id,
      sender: userId,
      content: 'Conversation fermée',
      messageType: 'system',
      status: 'delivered'
    });
    await systemMessage.save();

    res.json({
      success: true,
      message: 'Conversation fermée'
    });
  } catch (error) {
    console.error('Erreur lors de la fermeture de la conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la fermeture de la conversation'
    });
  }
};

/**
 * Rechercher dans les conversations et messages
 * @route GET /api/chat/search
 * @access Privé
 */
const searchChat = async (req, res) => {
  try {
    const { q, type, page = 1, limit = 20 } = req.query;
    const userId = req.user._id;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Terme de recherche trop court (minimum 2 caractères)'
      });
    }

    const searchRegex = new RegExp(q.trim(), 'i');

    // Rechercher dans les messages
    const messageFilter = {
      content: searchRegex,
      isDeleted: false
    };

    // Filtrer par type de conversation si spécifié
    if (type) {
      const conversationIds = await Conversation.find({
        type,
        'participants.user': userId,
        'participants.isActive': true
      }).distinct('_id');
      
      messageFilter.conversation = { $in: conversationIds };
    } else {
      // Limiter aux conversations de l'utilisateur
      const conversationIds = await Conversation.find({
        'participants.user': userId,
        'participants.isActive': true
      }).distinct('_id');
      
      messageFilter.conversation = { $in: conversationIds };
    }

    const messages = await Message.find(messageFilter)
      .populate('sender', 'name avatar role')
      .populate('conversation', 'title type participants')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Message.countDocuments(messageFilter);

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de la recherche:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la recherche'
    });
  }
};

module.exports = {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  markMessageAsRead,
  addReaction,
  removeReaction,
  closeConversation,
  searchChat
};
