# Système de Notifications et Emails

Ce document décrit le système de notifications et d'emails mis en place pour la plateforme Guinée Avicole.

## Fonctionnalités

### Notifications en temps réel
- Affichage des notifications dans l'interface utilisateur
- Marquage des notifications comme lues
- Suppression des notifications
- Compteur de notifications non lues
- Historique des notifications

### Emails transactionnels
- Confirmation de commande
- Mise à jour du statut de commande
- Réinitialisation de mot de passe
- Notifications personnalisées

## Configuration requise

### Variables d'environnement

Assurez-vous de configurer les variables d'environnement suivantes dans votre fichier `.env` :

```env
# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=votre_email@gmail.com
SMTP_PASS=votre_mot_de_passe_application
EMAIL_FROM_NAME="Guinée Avicole"
EMAIL_FROM_ADDRESS=no-reply@guineeavicole.com
SEND_EMAILS=true

# Application
APP_NAME="Guinée Avicole"
APP_URL=http://localhost:3000
```

### Dépendances

Assurez-vous d'avoir installé les dépendances suivantes :

```bash
npm install nodemailer ejs
```

## Structure du code

### Modèles

#### Notification
- `models/Notification.js` : Modèle Mongoose pour les notifications
- `models/User.js` : Mise à jour pour inclure les préférences de notification et le compteur de notifications non lues

### Contrôleurs

#### NotificationController
- `getMyNotifications` : Récupère les notifications de l'utilisateur connecté
- `markAsRead` : Marque une notification comme lue
- `markAllAsRead` : Marque toutes les notifications comme lues
- `deleteNotification` : Supprime une notification
- `deleteAllNotifications` : Supprime toutes les notifications
- `updateNotificationPreferences` : Met à jour les préférences de notification

#### OrderController (extensions)
- Intégration avec le système de notifications pour les mises à jour de commande

### Services

#### NotificationService
Gère la logique métier des notifications :
- Création de notifications
- Envoi de notifications en temps réel via Socket.IO
- Mise à jour des compteurs de notifications non lues
- Envoi d'emails de notification

#### EmailService
Gère l'envoi d'emails :
- Configuration SMTP
- Rendu des templates EJS
- Envoi d'emails transactionnels

### Modèles d'emails

Les modèles d'emails sont stockés dans `src/views/emails/` :

- `notification.ejs` : Modèle générique pour les notifications
- `order-confirmation.ejs` : Confirmation de commande
- `password-reset.ejs` : Réinitialisation de mot de passe

## Utilisation

### Créer une notification

```javascript
const { publishNotification } = require('./services/notificationService');

await publishNotification({
  recipient: userId,
  type: 'order_created',
  title: 'Nouvelle commande',
  message: 'Votre commande #12345 a été passée avec succès.',
  data: {
    orderId: '12345',
    orderNumber: 'CMD-12345',
    // Autres données personnalisées
  },
  sendEmail: true // Optionnel, true par défaut
});
```

### Envoyer un email personnalisé

```javascript
const { sendEmail } = require('./services/emailService');

await sendEmail({
  to: 'client@example.com',
  subject: 'Sujet de l\'email',
  template: 'nom-du-modele', // Sans l'extension .ejs
  context: {
    // Données à passer au template
    name: 'Nom du client',
    // ...
  }
});
```

## Personnalisation

### Ajouter un nouveau type de notification

1. Créez une nouvelle méthode dans `NotificationService` si nécessaire
2. Ajoutez une entrée dans l'énumération `type` du modèle Notification
3. Créez un template EJS si nécessaire dans `src/views/emails/`

### Personnaliser les modèles d'emails

Les modèles EJS peuvent être modifiés dans le dossier `src/views/emails/`. Utilisez les variables passées dans le contexte pour personnaliser le contenu.

## Tests

Pour tester le système de notifications :

1. Assurez-vous que les variables d'environnement sont correctement configurées
2. Exécutez les tests unitaires :
   ```bash
   npm test
   ```
3. Testez manuellement en utilisant les routes API ou en lançant des notifications depuis la console

## Dépannage

### Les emails ne sont pas envoyés
- Vérifiez les logs du serveur pour les erreurs SMTP
- Assurez-vous que `SEND_EMAILS=true` dans votre fichier .env
- Vérifiez les informations d'identification SMTP

### Les notifications en temps réel ne fonctionnent pas
- Vérifiez que Socket.IO est correctement configuré
- Vérifiez que le client est connecté au bon namespace
- Vérifiez les erreurs dans la console du navigateur

## Sécurité

- Ne stockez jamais de mots de passe en clair dans le code
- Utilisez toujours HTTPS en production
- Validez et échappez toutes les entrées utilisateur
- Limitez le taux de requêtes pour éviter le spam

## Licence

Ce projet est sous licence MIT. Voir le fichier LICENSE pour plus de détails.
