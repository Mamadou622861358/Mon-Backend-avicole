const nodemailer = require('nodemailer');
const path = require('path');
const ejs = require('ejs');
const config = require('../config');

// Créer un transporteur SMTP réutilisable
let transporter = null;

if (config.email.sendEmails) {
  transporter = nodemailer.createTransport({
    host: config.email.smtp.host,
    port: config.email.smtp.port,
    secure: config.email.smtp.secure, // true pour le port 465, false pour les autres ports
    auth: {
      user: config.email.smtp.auth.user,
      pass: config.email.smtp.auth.pass
    },
    tls: {
      // Ne pas échouer sur des certificats invalides
      rejectUnauthorized: false
    }
  });

  // Vérifier la connexion au serveur SMTP
  transporter.verify((error) => {
    if (error) {
      console.error('Erreur de connexion au serveur SMTP:', error);
    } else {
      console.log('✅ Serveur SMTP prêt à envoyer des emails');
    }
  });
} else {
  console.log('ℹ️ Envoi d\'emails désactivé en mode développement');
}

/**
 * Envoyer un email
 * @param {Object} options - Options de l'email
 * @param {string|Array} options.to - Destinataire(s) de l'email
 * @param {string} options.subject - Sujet de l'email
 * @param {string} options.text - Corps de l'email en texte brut
 * @param {string} [options.html] - Corps de l'email en HTML (optionnel)
 * @param {Array} [options.attachments] - Pièces jointes (optionnel)
 * @returns {Promise} Promesse résolue avec les informations d'envoi
 */
const sendEmail = async (options) => {
  try {
    // Vérifier si l'envoi d'emails est désactivé
    if (!config.email.sendEmails) {
      console.log(`📧 [SIMULATION] Email non envoyé (mode développement) à ${options.to}: ${options.subject}`);
      return { message: 'Email simulé (mode développement activé)' };
    }

    // Vérifier que le transporteur est configuré
    if (!transporter) {
      throw new Error('Le service d\'emails n\'est pas correctement configuré');
    }

    // Options par défaut
    const mailOptions = {
      from: `"${config.email.from.name}" <${config.email.from.address}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments
    };

    // Envoyer l'email
    const info = await transporter.sendMail(mailOptions);
    console.log(`📧 Email envoyé à ${options.to}: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    throw new Error(`Échec de l'envoi de l'email: ${error.message}`);
  }
};

/**
 * Rendre un template EJS en HTML
 * @param {string} templateName - Nom du fichier de template (sans extension)
 * @param {Object} data - Données à passer au template
 * @returns {Promise<string>} HTML rendu
 */
const renderTemplate = async (templateName, data = {}) => {
  try {
    const templatePath = path.join(__dirname, '..', 'views', 'emails', `${templateName}.ejs`);
    
    // Options pour EJS
    const options = {
      root: path.join(__dirname, '..', 'views', 'emails'),
      ...data,
      // Fonctions utilitaires pour les templates
      formatDate: (date) => new Date(date).toLocaleDateString('fr-FR'),
      formatCurrency: (amount, currency = 'GNF') => {
        return new Intl.NumberFormat('fr-GN', {
          style: 'currency',
          currency: currency,
          minimumFractionDigits: 0,
          maximumFractionDigits: 0
        }).format(amount);
      },
      appName: config.app.name,
      appUrl: config.app.url,
      currentYear: new Date().getFullYear()
    };
    
    // Rendre le template avec les données
    return await ejs.renderFile(templatePath, options);
  } catch (error) {
    console.error(`Erreur lors du rendu du template ${templateName}:`, error);
    throw error;
  }
};

/**
 * Envoyer un email de confirmation de commande
 * @param {Object} user - Utilisateur destinataire
 * @param {Object} order - Commande à confirmer
 * @returns {Promise} Promesse résolue lorsque l'email est envoyé
 */
const sendOrderConfirmationEmail = async (user, order) => {
  try {
    // Rendre le template avec les données de la commande
    const html = await renderTemplate('order-confirmation', {
      user,
      order,
      orderItems: order.items,
      orderTotal: order.totalAmount,
      orderDate: order.createdAt,
      deliveryAddress: order.shippingAddress
    });
    
    // Envoyer l'email
    return await sendEmail({
      to: user.email,
      subject: `Confirmation de votre commande #${order.orderNumber}`,
      text: `Bonjour ${user.name},\n\nMerci pour votre commande #${order.orderNumber}. Nous avons bien reçu votre commande et la traitons dès à présent.\n\nCordialement,\nL'équipe ${config.app.name}`,
      html
    });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de confirmation de commande:', error);
    throw error;
  }
};

/**
 * Envoyer un email de réinitialisation de mot de passe
 * @param {Object} user - Utilisateur destinataire
 * @param {string} resetToken - Jeton de réinitialisation
 * @returns {Promise} Promesse résolue lorsque l'email est envoyé
 */
const sendPasswordResetEmail = async (user, resetToken) => {
  try {
    const resetUrl = `${config.app.url}/reset-password?token=${resetToken}`;
    
    // Rendre le template avec les données
    const html = await renderTemplate('password-reset', {
      user,
      resetUrl,
      expiresIn: '1 heure' // Durée de validité du jeton
    });
    
    // Envoyer l'email
    return await sendEmail({
      to: user.email,
      subject: 'Réinitialisation de votre mot de passe',
      text: `Bonjour ${user.name},\n\nVous avez demandé à réinitialiser votre mot de passe. Veuillez cliquer sur le lien ci-dessous pour définir un nouveau mot de passe :\n\n${resetUrl}\n\nCe lien expirera dans 1 heure.\n\nSi vous n'avez pas demandé cette réinitialisation, veuillez ignorer cet email.\n\nCordialement,\nL'équipe ${config.app.name}`,
      html
    });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de réinitialisation de mot de passe:', error);
    throw error;
  }
};

/**
 * Envoyer un email de notification générique
 * @param {Object} user - Utilisateur destinataire
 * @param {Object} notification - Données de la notification
 * @returns {Promise} Promesse résolue lorsque l'email est envoyé
 */
const sendNotificationEmail = async (user, notification) => {
  try {
    // Rendre le template avec les données de la notification
    const html = await renderTemplate('notification', {
      user,
      notification,
      notificationDate: new Date()
    });
    
    // Envoyer l'email
    return await sendEmail({
      to: user.email,
      subject: notification.title || 'Nouvelle notification',
      text: `Bonjour ${user.name},\n\n${notification.message}\n\nCordialement,\nL'équipe ${config.app.name}`,
      html
    });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de notification:', error);
    throw error;
  }
};

module.exports = {
  sendEmail,
  renderTemplate,
  sendOrderConfirmationEmail,
  sendPasswordResetEmail,
  sendNotificationEmail
};
