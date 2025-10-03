# 🚀 Backend GuinéeAvicole

API REST pour la plateforme de gestion des fermes avicoles guinéennes.

## 📋 Fonctionnalités

- ✅ Authentification JWT (inscription, connexion, refresh tokens)
- ✅ Gestion des utilisateurs (clients, producteurs, admins)
- ✅ Modèles Mongoose avec validation
- ✅ Middleware de sécurité (helmet, CORS, rate limiting)
- ✅ Validation des données avec express-validator
- ✅ Gestion globale des erreurs
- ✅ Tests unitaires et d'intégration
- ✅ Documentation Swagger

## 🛠️ Technologies

- **Node.js** 18+
- **Express.js** - Framework web
- **MongoDB** - Base de données
- **Mongoose** - ODM MongoDB
- **JWT** - Authentification
- **bcryptjs** - Hash des mots de passe
- **Jest** - Tests
- **Supertest** - Tests d'API

## 📦 Installation

```bash
# Installer les dépendances
npm install

# Copier la configuration d'environnement
cp env.example .env

# Configurer les variables d'environnement dans .env
```

## 🔧 Configuration

Créer un fichier `.env` avec les variables suivantes :

```env
# Base de données
MONGODB_URI=mongodb://localhost:27017/guinee_avicole

# JWT
JWT_SECRET=votre_secret_jwt_tres_securise
JWT_REFRESH_SECRET=votre_refresh_secret_tres_securise
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Serveur
PORT=5000
NODE_ENV=development

# Sécurité
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Uploads
UPLOAD_PATH=./uploads
MAX_FILE_SIZE=5242880

# CORS
CORS_ORIGIN=http://localhost:3000
```

## 🚀 Démarrage

### Développement

```bash
# Démarrer avec nodemon (rechargement automatique)
npm run dev

# Ou démarrer directement
node start-dev.js
```

### Production

```bash
npm start
```

## 🧪 Tests

```bash
# Tous les tests
npm test

# Tests en mode watch
npm run test:watch

# Tests avec couverture
npm run test:coverage

# Tests unitaires uniquement
npm test -- tests/unit/

# Tests d'intégration uniquement
npm test -- tests/integration/
```

## 📚 API Endpoints

### Authentification

- `POST /api/auth/register` - Inscription
- `POST /api/auth/login` - Connexion
- `POST /api/auth/refresh-token` - Rafraîchir le token
- `POST /api/auth/logout` - Déconnexion
- `GET /api/auth/profile` - Profil utilisateur

### Documentation

- `GET /api-docs` - Interface Swagger
- `GET /health` - Santé de l'API
- `GET /` - Informations de l'API

## 🏗️ Structure du Projet

```
src/
├── config/          # Configuration
├── controllers/     # Contrôleurs
├── middleware/      # Middlewares
├── models/          # Modèles Mongoose
├── routes/          # Routes API
├── scripts/         # Scripts utilitaires
├── utils/           # Utilitaires
└── server.js        # Serveur principal

tests/
├── integration/     # Tests d'intégration
├── unit/           # Tests unitaires
└── setup.js        # Configuration des tests
```

## 🔒 Sécurité

- **Helmet** - Headers de sécurité
- **CORS** - Contrôle d'accès cross-origin
- **Rate Limiting** - Protection contre les attaques DDoS
- **JWT** - Authentification sécurisée
- **bcrypt** - Hash des mots de passe
- **Validation** - Validation des données d'entrée

## 🐳 Docker

```bash
# Construire l'image
docker build -t guinee-avicole-backend .

# Lancer le conteneur
docker run -p 5000:5000 guinee-avicole-backend
```

## 📝 Logs

Les logs sont affichés dans la console avec les informations suivantes :

- Requêtes HTTP avec timestamp
- Erreurs de validation
- Erreurs de base de données
- Erreurs JWT

## 🚨 Dépannage

### Erreur de connexion MongoDB

- Vérifier que MongoDB est démarré
- Vérifier l'URI de connexion
- Vérifier les permissions

### Erreur JWT

- Vérifier les clés secrètes
- Vérifier l'expiration des tokens
- Vérifier la configuration des timeouts

### Erreurs de validation

- Vérifier le format des données envoyées
- Vérifier les règles de validation dans les modèles
- Vérifier les middlewares de validation

## 🤝 Contribution

1. Fork le projet
2. Créer une branche feature
3. Commiter les changements
4. Pousser vers la branche
5. Créer une Pull Request

## 📄 Licence

MIT License
 
 ---
 
 ## 🗄️ MongoDB & Migration (Local)
 
 ### Configuration rapide
 
 - Par défaut, le backend tente de se connecter à MongoDB local sur `mongodb://127.0.0.1:27017/guinee_avicole`.
 - Vous pouvez surcharger via la variable d’environnement `MONGO_URI`.
 - Si MongoDB n’est pas disponible, le backend bascule automatiquement en stockage JSON (fallback) pour les modules concernés (Devis, Inbox Fermes).
 
 ### Démarrer MongoDB local
 
 - Windows Service: démarrer le service "MongoDB" (ou installer MongoDB Community)
 - Ligne de commande: `mongod --dbpath <votre_chemin_db>` (si installé)
 
 ### Migration des données JSON -> MongoDB
 
 Des fichiers JSON sont utilisés en fallback:
 
 - `backend/data/quotes.json`
 - `backend/data/farm-contacts.json`
 
 Un script permet d’importer ces données dans MongoDB:
 
 ```bash
 # Shell générique (Linux/Mac)
 MONGO_URI="mongodb://127.0.0.1:27017/guinee_avicole" npm run migrate:json
 
 # Windows PowerShell
 $env:MONGO_URI="mongodb://127.0.0.1:27017/guinee_avicole"; npm run migrate:json
 
 # Sans variable (utilise l'URI par défaut)
 npm run migrate:json
 ```
 
 Le script évite les doublons évidents et conserve les dates si présentes. Collections cibles:
 
 - `quotes` (devis)
 - `farmcontacts` (inbox fermes)
 
 ### Notes
 
 - Les endpoints Devis et Inbox Fermes utilisent MongoDB dès qu’il est disponible, sinon le JSON.
 - Les notifications SSE continuent de fonctionner dans les deux cas.
