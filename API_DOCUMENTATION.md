# Documentation API Backend - GuinéeAvicole

## Nouvelles Fonctionnalités Implémentées

Cette documentation couvre les nouvelles APIs ajoutées au backend de GuinéeAvicole pour supporter les fonctionnalités de chat, services, gestion des fermes et upload d'images.

## Table des Matières

1. [API Chat en Temps Réel](#api-chat-en-temps-réel)
2. [API Services (Devis & Projets Industriels)](#api-services)
3. [API Upload d'Images de Profil](#api-upload-dimages-de-profil)
4. [API Fermes (Mise à jour)](#api-fermes)
5. [API Avis (Mise à jour)](#api-avis)
6. [Socket.IO Configuration](#socketio-configuration)
7. [Installation et Configuration](#installation-et-configuration)

---

## API Chat en Temps Réel

### Base URL: `/api/v1/chat`

#### Conversations

**GET /conversations**
- Description: Récupérer toutes les conversations de l'utilisateur
- Auth: Requis
- Query Params:
  - `page` (optionnel): Numéro de page (défaut: 1)
  - `limit` (optionnel): Nombre d'éléments par page (défaut: 20)
  - `type` (optionnel): Type de conversation (support, producteurs, livraison, general)

**POST /conversations**
- Description: Créer une nouvelle conversation
- Auth: Requis
- Body:
```json
{
  "participants": [
    {
      "user": "userId",
      "role": "client|admin|producteur"
    }
  ],
  "type": "support|producteurs|livraison|general",
  "title": "Titre optionnel"
}
```

**GET /conversations/:id/messages**
- Description: Récupérer les messages d'une conversation
- Auth: Requis
- Query Params:
  - `page` (optionnel): Numéro de page
  - `limit` (optionnel): Nombre de messages par page

**POST /conversations/:id/messages**
- Description: Envoyer un message dans une conversation
- Auth: Requis
- Content-Type: multipart/form-data (pour les fichiers)
- Body:
```json
{
  "content": "Contenu du message",
  "messageType": "text|image|file|system",
  "replyTo": "messageId optionnel"
}
```

#### Messages

**PUT /messages/:id/read**
- Description: Marquer un message comme lu
- Auth: Requis

**POST /messages/:id/reactions**
- Description: Ajouter une réaction à un message
- Auth: Requis
- Body:
```json
{
  "emoji": "😀"
}
```

**DELETE /messages/:id/reactions**
- Description: Supprimer une réaction d'un message
- Auth: Requis

#### Utilitaires

**PUT /conversations/:id/close**
- Description: Fermer une conversation
- Auth: Requis

**GET /search**
- Description: Rechercher dans les conversations et messages
- Auth: Requis
- Query Params:
  - `q`: Terme de recherche (minimum 2 caractères)
  - `type` (optionnel): Type de conversation
  - `page`, `limit`: Pagination

---

## API Services

### Base URL: `/api/v1/services`

#### Devis

**POST /quotes**
- Description: Créer une demande de devis
- Auth: Requis
- Content-Type: multipart/form-data
- Body:
```json
{
  "serviceType": "equipement_pondeuses|equipement_chair|abattoir|couvoir|...",
  "projectDetails": {
    "title": "Titre du projet",
    "description": "Description détaillée",
    "capacity": 1000,
    "budget": {
      "min": 50000000,
      "max": 100000000,
      "currency": "GNF"
    },
    "location": {
      "city": "Conakry",
      "region": "Conakry",
      "address": "Adresse complète"
    }
  },
  "specifications": {
    "equipmentNeeded": ["Équipement 1", "Équipement 2"],
    "technicalRequirements": "Exigences techniques"
  }
}
```

**GET /quotes**
- Description: Récupérer les devis (client: ses devis, admin: tous)
- Auth: Requis
- Query Params:
  - `page`, `limit`: Pagination
  - `status`: Filtrer par statut
  - `serviceType`: Filtrer par type de service

**GET /quotes/:id**
- Description: Récupérer un devis spécifique
- Auth: Requis

**PUT /quotes/:id/status** (Admin uniquement)
- Description: Mettre à jour le statut d'un devis
- Auth: Requis (Admin)
- Body:
```json
{
  "status": "pending|in_review|quoted|accepted|rejected|expired"
}
```

**POST /quotes/:id/generate** (Admin uniquement)
- Description: Générer un devis (réponse du fournisseur)
- Auth: Requis (Admin)
- Body:
```json
{
  "provider": "userId",
  "totalAmount": 75000000,
  "breakdown": [
    {
      "item": "Équipement principal",
      "quantity": 1,
      "unitPrice": 50000000,
      "totalPrice": 50000000
    }
  ],
  "validUntil": "2024-12-31",
  "deliveryTime": "60 jours"
}
```

**POST /quotes/:id/communications**
- Description: Ajouter une communication à un devis
- Auth: Requis
- Body:
```json
{
  "message": "Message de communication",
  "to": "userId destinataire"
}
```

#### Projets Industriels

**GET /industrial-projects**
- Description: Récupérer tous les projets industriels
- Auth: Public
- Query Params:
  - `page`, `limit`: Pagination
  - `category`: Filtrer par catégorie
  - `minPrice`, `maxPrice`: Filtrer par prix
  - `search`: Recherche textuelle
  - `featured`: Projets mis en avant

**GET /industrial-projects/:id**
- Description: Récupérer un projet industriel spécifique
- Auth: Public

**POST /industrial-projects** (Admin uniquement)
- Description: Créer un projet industriel
- Auth: Requis (Admin)
- Content-Type: multipart/form-data

**POST /industrial-projects/:id/calculate-roi**
- Description: Calculer le ROI pour un projet
- Auth: Public
- Body:
```json
{
  "capacity": 5000,
  "productionType": "pondeuses|chair|reproducteurs",
  "region": "Conakry",
  "experienceLevel": "debutant|intermediaire|expert"
}
```

#### Statistiques

**GET /stats** (Admin uniquement)
- Description: Récupérer les statistiques des services
- Auth: Requis (Admin)

---

## API Upload d'Images de Profil

### Base URL: `/api/v1/users`

**POST /me/photo**
- Description: Upload/mettre à jour la photo de profil
- Auth: Requis
- Content-Type: multipart/form-data
- Body: Fichier image (photo)
- Formats acceptés: JPEG, JPG, PNG, GIF
- Taille max: 5MB

**DELETE /me/photo**
- Description: Supprimer la photo de profil
- Auth: Requis

---

## API Fermes

### Base URL: `/api/v1/farms`

Les routes existantes ont été améliorées pour supporter:
- Upload d'images multiples
- Gestion des lots de volailles
- Système de certification
- Géolocalisation
- Statistiques avancées

---

## API Avis

### Base URL: `/api/v1/reviews`

Les routes existantes supportent:
- Avis sur fermes et produits
- Système de notation 1-5 étoiles
- Réactions "utile/pas utile"
- Réponses des vendeurs
- Modération et signalement

---

## Socket.IO Configuration

### Événements Client → Serveur

- `join_conversations`: Rejoindre toutes les conversations de l'utilisateur
- `join_conversation`: Rejoindre une conversation spécifique
- `leave_conversation`: Quitter une conversation
- `send_message`: Envoyer un message
- `mark_message_read`: Marquer un message comme lu
- `typing_start`: Commencer à taper
- `typing_stop`: Arrêter de taper
- `add_reaction`: Ajouter une réaction
- `remove_reaction`: Supprimer une réaction

### Événements Serveur → Client

- `conversations_joined`: Confirmation de jointure des conversations
- `conversation_joined`: Confirmation de jointure d'une conversation
- `new_message`: Nouveau message reçu
- `message_sent`: Confirmation d'envoi de message
- `message_read`: Message marqué comme lu
- `user_online`: Utilisateur en ligne
- `user_offline`: Utilisateur hors ligne
- `user_typing`: Utilisateur en train de taper
- `user_stop_typing`: Utilisateur a arrêté de taper
- `message_reaction`: Réaction ajoutée/supprimée
- `notification`: Notification en temps réel
- `error`: Erreur

### Authentification Socket.IO

Les connexions Socket.IO nécessitent un token JWT valide:

```javascript
const socket = io('http://localhost:5000', {
  auth: {
    token: 'your-jwt-token'
  }
});
```

---

## Installation et Configuration

### 1. Dépendances

Toutes les dépendances nécessaires sont déjà dans le `package.json`:
- `socket.io`: Chat en temps réel
- `multer`: Upload de fichiers
- `mongoose-paginate-v2`: Pagination
- `express-validator`: Validation des données

### 2. Variables d'Environnement

Ajoutez dans votre `.env`:

```env
# Socket.IO
FRONTEND_URL=http://localhost:3000

# Upload
MAX_FILE_SIZE=5242880
UPLOAD_PATH=./uploads

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
```

### 3. Dossiers d'Upload

Les dossiers suivants sont créés automatiquement:
- `uploads/profiles/`: Photos de profil
- `uploads/farms/`: Images de fermes
- `uploads/products/`: Images de produits
- `uploads/chat/`: Fichiers de chat
- `uploads/quotes/`: Documents de devis
- `uploads/projects/`: Médias des projets industriels
- `uploads/communications/`: Fichiers de communications

### 4. Seeding des Données de Test

Pour peupler la base avec des données de test:

```bash
node src/scripts/seedNewFeatures.js
```

Comptes créés:
- Admin: `admin@test.com` / `password123`
- Producteur 1: `mamadou@ferme.com` / `password123`
- Producteur 2: `ibrahim@producteur.com` / `password123`
- Client: `aissatou@client.com` / `password123`

### 5. Tests des APIs

Pour tester toutes les nouvelles APIs:

```bash
node test-new-apis.js
```

---

## Codes d'Erreur

### Erreurs Communes

- `400`: Données invalides ou manquantes
- `401`: Non authentifié
- `403`: Non autorisé (permissions insuffisantes)
- `404`: Ressource non trouvée
- `413`: Fichier trop volumineux
- `429`: Trop de requêtes (rate limiting)
- `500`: Erreur serveur interne

### Erreurs Spécifiques

#### Chat
- `CONVERSATION_NOT_FOUND`: Conversation non trouvée
- `MESSAGE_NOT_FOUND`: Message non trouvé
- `INVALID_PARTICIPANT`: Participant invalide

#### Services
- `QUOTE_NOT_FOUND`: Devis non trouvé
- `PROJECT_NOT_FOUND`: Projet non trouvé
- `INVALID_SERVICE_TYPE`: Type de service invalide

#### Upload
- `FILE_TOO_LARGE`: Fichier trop volumineux
- `INVALID_FILE_TYPE`: Type de fichier non autorisé
- `UPLOAD_FAILED`: Échec de l'upload

---

## Sécurité

### Authentification
- JWT tokens avec expiration
- Middleware d'authentification sur toutes les routes protégées
- Vérification des rôles utilisateur

### Validation
- Validation stricte des données d'entrée avec `express-validator`
- Sanitisation contre les injections NoSQL et XSS
- Limitation du taux de requêtes

### Upload de Fichiers
- Validation des types de fichiers
- Limitation de la taille des fichiers
- Stockage sécurisé avec noms de fichiers uniques

### Socket.IO
- Authentification JWT pour les connexions
- Vérification des permissions pour chaque événement
- Isolation des salles par conversation

---

## Performance

### Optimisations Implémentées

- Index MongoDB sur les champs fréquemment recherchés
- Pagination sur toutes les listes
- Compression des réponses HTTP
- Cache des requêtes fréquentes
- Limitation des connexions Socket.IO

### Monitoring

- Logs détaillés des erreurs
- Métriques de performance
- Surveillance des connexions Socket.IO
- Alertes sur les erreurs critiques

---

## Maintenance

### Nettoyage des Fichiers

Implémentez un script de nettoyage pour supprimer:
- Les fichiers orphelins (non référencés en base)
- Les conversations fermées anciennes
- Les messages supprimés définitivement

### Sauvegarde

Sauvegardez régulièrement:
- Base de données MongoDB
- Dossier `uploads/` complet
- Configuration et variables d'environnement

---

Cette documentation couvre toutes les nouvelles fonctionnalités backend implémentées. Pour toute question ou problème, consultez les logs du serveur ou contactez l'équipe de développement.
