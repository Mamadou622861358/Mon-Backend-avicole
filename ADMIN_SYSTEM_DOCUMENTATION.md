# Documentation Système d'Administration - GuinéeAvicole

## Vue d'ensemble

Le système d'administration de GuinéeAvicole est une solution complète permettant aux administrateurs de gérer tous les aspects de la plateforme avicole. Il offre des fonctionnalités avancées de gestion, modération, analytics et configuration.

## Table des Matières

1. [Fonctionnalités Principales](#fonctionnalités-principales)
2. [Architecture du Système](#architecture-du-système)
3. [APIs d'Administration](#apis-dadministration)
4. [Authentification et Sécurité](#authentification-et-sécurité)
5. [Dashboard et Analytics](#dashboard-et-analytics)
6. [Gestion des Entités](#gestion-des-entités)
7. [Système de Notifications](#système-de-notifications)
8. [Configuration Système](#configuration-système)
9. [Scripts et Maintenance](#scripts-et-maintenance)
10. [Tests et Validation](#tests-et-validation)

---

## Fonctionnalités Principales

### 🎯 Gestion Complète
- **Utilisateurs** : CRUD complet, gestion des rôles, activation/désactivation
- **Produits** : Modération, approbation, gestion des catégories
- **Commandes** : Suivi, mise à jour des statuts, annulation
- **Fermes** : Vérification, modération, gestion des certifications
- **Avis** : Modération, approbation/rejet, gestion des signalements

### 📊 Analytics et Rapports
- **Dashboard en temps réel** : Statistiques globales, KPIs, graphiques
- **Rapports de ventes** : Évolution, top produits, revenus par période
- **Rapports utilisateurs** : Croissance, répartition par rôle/région
- **Analytics avancés** : Métriques personnalisées, filtres temporels

### 🔧 Configuration et Maintenance
- **Configuration système** : Paramètres globaux, modes de maintenance
- **Gestion des notifications** : Broadcast, préférences, templates
- **Sécurité** : Gestion des permissions, logs d'audit
- **Maintenance** : Scripts de migration, nettoyage automatique

---

## Architecture du Système

### Structure des Fichiers

```
backend/src/
├── controllers/
│   ├── adminController.js          # Contrôleur principal admin
│   └── notificationController.js   # Gestion notifications utilisateur
├── routes/
│   ├── adminRoutes.js             # Routes d'administration
│   └── notificationRoutes.js      # Routes notifications
├── models/
│   ├── SystemConfig.js            # Configuration système
│   ├── Notification.js            # Modèle notifications
│   ├── Order.js                   # Modèle commandes
│   └── User.js                    # Modèle utilisateurs (étendu)
├── validations/
│   └── adminValidation.js         # Validations admin
├── services/
│   └── notificationService.js     # Service notifications
└── scripts/
    ├── migrateDatabase.js         # Migration base de données
    └── seedNewFeatures.js         # Données de test
```

### Modèles de Données

#### SystemConfig
Configuration centralisée du système avec paramètres pour :
- Informations générales du site
- Configuration monétaire et taxes
- Méthodes de paiement
- Paramètres de livraison
- Fonctionnalités activées/désactivées
- Sécurité et limites

#### Notification
Système de notifications avec support pour :
- Notifications en temps réel (Socket.IO)
- Notifications par email
- Préférences utilisateur
- Broadcast par rôle
- Métadonnées et entités liées

---

## APIs d'Administration

### Base URL: `/api/v1/admin`

#### Dashboard et Statistiques

**GET /dashboard/stats**
- Statistiques générales de la plateforme
- Paramètres : `period` (7d, 30d, 90d, 1y)
- Retourne : utilisateurs, commandes, revenus, évolution

**GET /reports/sales**
- Rapport détaillé des ventes
- Paramètres : `startDate`, `endDate`, `groupBy`
- Retourne : données agrégées par période

**GET /reports/users**
- Rapport des utilisateurs
- Paramètres : `startDate`, `endDate`
- Retourne : croissance, répartition par rôle/région

#### Gestion des Utilisateurs

**GET /users**
- Liste paginée des utilisateurs
- Filtres : `role`, `isActive`, `search`
- Support pagination et tri

**POST /users**
- Création d'un nouvel utilisateur
- Validation complète des données
- Génération automatique du mot de passe

**PATCH /users/:id**
- Mise à jour d'un utilisateur
- Champs modifiables : informations personnelles, rôle, statut

**DELETE /users/:id**
- Suppression d'un utilisateur
- Vérification des dépendances

**PATCH /users/:id/toggle-status**
- Activation/désactivation rapide
- Mise à jour du statut `isActive`

#### Gestion des Produits

**GET /products**
- Liste des produits avec filtres
- Filtres : `category`, `status`, `seller`

**POST /products**
- Création d'un produit par l'admin
- Validation des données et images

**PATCH /products/:id/moderate**
- Modération d'un produit
- Statuts : `pending`, `approved`, `rejected`
- Raison obligatoire pour rejet

#### Gestion des Commandes

**GET /orders**
- Liste des commandes avec détails
- Filtres : `status`, `paymentStatus`, `customer`

**GET /orders/:id**
- Détails complets d'une commande
- Informations client, produits, livraison

**PATCH /orders/:id/status**
- Mise à jour du statut de commande
- Statuts : `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`

**PATCH /orders/:id/cancel**
- Annulation d'une commande
- Raison obligatoire, notifications automatiques

#### Gestion des Fermes

**GET /farms**
- Liste des fermes enregistrées
- Filtres : `isVerified`, `owner`, `region`

**PATCH /farms/:id/moderate**
- Vérification/modération d'une ferme
- Mise à jour du statut `isVerified`

#### Gestion des Avis

**GET /reviews**
- Liste des avis avec modération
- Filtres : `status`, `rating`, `target`

**PATCH /reviews/:id/moderate**
- Modération d'un avis
- Statuts : `pending`, `approved`, `rejected`

#### Notifications Système

**POST /notifications/broadcast**
- Envoi de notifications broadcast
- Ciblage par rôle utilisateur
- Support email et temps réel

#### Configuration

**GET /config**
- Récupération de la configuration système
- Tous les paramètres globaux

**PATCH /config**
- Mise à jour de la configuration
- Validation des paramètres critiques

---

## Authentification et Sécurité

### Middleware de Protection

Toutes les routes admin sont protégées par :
1. **Authentification JWT** : Vérification du token valide
2. **Autorisation par rôle** : Restriction aux utilisateurs `admin`
3. **Validation des données** : Express-validator sur tous les endpoints

### Permissions et Rôles

- **Admin** : Accès complet à toutes les fonctionnalités
- **Producteur** : Accès limité à ses propres données
- **Client** : Aucun accès aux fonctions admin

### Sécurité des Données

- **Validation stricte** : Tous les inputs sont validés
- **Sanitisation** : Protection contre XSS et injections
- **Rate limiting** : Limitation des requêtes par IP
- **Logs d'audit** : Traçabilité des actions admin

---

## Dashboard et Analytics

### Métriques Principales

#### Vue d'ensemble
- Nombre total d'utilisateurs
- Nombre de produits actifs
- Commandes en cours
- Revenus du mois
- Nouvelles inscriptions
- Commandes en attente

#### Graphiques et Tendances
- Évolution des ventes (30 derniers jours)
- Répartition des commandes par statut
- Top 10 des produits les plus vendus
- Croissance des utilisateurs par mois

#### Filtres Temporels
- 7 derniers jours
- 30 derniers jours
- 90 derniers jours
- 1 année

### Rapports Avancés

#### Rapport des Ventes
```json
{
  "period": "2024-01-01 to 2024-01-31",
  "totalRevenue": 15750000,
  "totalOrders": 245,
  "averageOrderValue": 64285,
  "salesByDay": [...],
  "topProducts": [...],
  "salesByCategory": [...]
}
```

#### Rapport des Utilisateurs
```json
{
  "totalUsers": 1250,
  "newUsers": 85,
  "usersByRole": {
    "client": 1100,
    "producteur": 145,
    "admin": 5
  },
  "usersByRegion": [...],
  "userGrowth": [...]
}
```

---

## Gestion des Entités

### Utilisateurs

#### Fonctionnalités
- **CRUD complet** : Création, lecture, mise à jour, suppression
- **Gestion des rôles** : Client, Producteur, Admin
- **Activation/Désactivation** : Contrôle de l'accès
- **Recherche avancée** : Par nom, email, téléphone, rôle
- **Filtres** : Statut, rôle, date d'inscription

#### Actions Disponibles
- Créer un nouvel utilisateur
- Modifier les informations
- Changer le rôle
- Activer/désactiver le compte
- Supprimer définitivement
- Voir l'historique des commandes
- Consulter les avis laissés

### Produits

#### Modération
- **Approbation** : Validation des nouveaux produits
- **Rejet** : Refus avec raison obligatoire
- **Modification** : Correction des informations
- **Suppression** : Retrait de la plateforme

#### Critères de Modération
- Conformité des images
- Exactitude des descriptions
- Prix cohérents
- Catégorie appropriée
- Respect des conditions d'utilisation

### Commandes

#### Suivi Complet
- **Statuts** : Pending → Confirmed → Processing → Shipped → Delivered
- **Paiements** : Suivi des statuts de paiement
- **Livraison** : Gestion des adresses et délais
- **Annulation** : Processus d'annulation avec raisons

#### Actions Administrateur
- Confirmer une commande
- Mettre à jour le statut
- Annuler avec raison
- Modifier l'adresse de livraison
- Ajouter des notes internes

### Fermes

#### Processus de Vérification
1. **Soumission** : Le producteur soumet sa ferme
2. **Vérification** : L'admin vérifie les informations
3. **Validation** : Approbation ou rejet avec commentaires
4. **Certification** : Attribution du badge vérifié

#### Critères de Vérification
- Existence physique de la ferme
- Conformité des certifications
- Exactitude des informations de contact
- Respect des normes sanitaires

### Avis et Commentaires

#### Modération
- **Approbation automatique** : Pour les utilisateurs de confiance
- **Modération manuelle** : Pour les nouveaux utilisateurs
- **Signalements** : Traitement des contenus inappropriés
- **Réponses** : Gestion des réponses des vendeurs

---

## Système de Notifications

### Types de Notifications

#### Notifications Système
- Maintenance programmée
- Nouvelles fonctionnalités
- Mises à jour importantes
- Alertes de sécurité

#### Notifications Métier
- Nouvelle commande
- Changement de statut
- Nouveau message
- Avis reçu
- Produit approuvé/rejeté

### Canaux de Diffusion

#### Temps Réel (Socket.IO)
- Notifications instantanées
- Mise à jour des compteurs
- Alertes visuelles
- Sons de notification

#### Email
- Notifications importantes
- Résumés périodiques
- Confirmations d'actions
- Rappels

#### Push Notifications
- Notifications mobiles
- Alertes critiques
- Rappels d'actions

### Gestion des Préférences

#### Par Utilisateur
```json
{
  "email": true,
  "push": true,
  "orderUpdates": true,
  "promotions": false,
  "news": true
}
```

#### Par Type
- Commandes et livraisons
- Promotions et offres
- Actualités et nouveautés
- Messages et communications
- Alertes de sécurité

---

## Configuration Système

### Paramètres Généraux

#### Informations du Site
- Nom du site
- Description
- Logo et favicon
- Informations de contact

#### Configuration Monétaire
- Devise par défaut (GNF)
- Taux de change
- Taux de taxe (18%)
- Seuils de livraison gratuite

#### Méthodes de Paiement
- Paiement à la livraison
- Orange Money
- MTN Mobile Money
- Virement bancaire

### Paramètres Techniques

#### Sécurité
- Tentatives de connexion max
- Durée de verrouillage
- Longueur minimale du mot de passe
- Vérification email obligatoire

#### Uploads
- Taille maximale des fichiers
- Types de fichiers autorisés
- Dossiers de stockage
- Compression automatique

#### Limites
- Produits par utilisateur
- Images par produit
- Articles par commande
- Avis par produit

### Mode Maintenance

#### Activation
- Basculement en mode maintenance
- Message personnalisé
- Accès admin préservé
- Redirection automatique

#### Planification
- Maintenance programmée
- Notifications préalables
- Estimation de durée
- Communication utilisateurs

---

## Scripts et Maintenance

### Migration de Base de Données

#### Script de Migration
```bash
# Exécuter la migration
node src/scripts/migrateDatabase.js

# Rollback si nécessaire
node src/scripts/migrateDatabase.js rollback
```

#### Fonctionnalités
- Ajout des champs de notifications
- Création de la configuration système
- Mise à jour des rôles utilisateurs
- Création des index de performance
- Nettoyage des données obsolètes

### Seeding des Données

#### Données de Test
```bash
# Créer les données de test
node src/scripts/seedNewFeatures.js
```

#### Contenu Créé
- Utilisateurs de test (admin, producteurs, clients)
- Fermes d'exemple avec données réalistes
- Projets industriels complets
- Avis et évaluations
- Conversations de chat

### Maintenance Automatique

#### Nettoyage Périodique
- Suppression des notifications anciennes
- Nettoyage des fichiers orphelins
- Archivage des données obsolètes
- Optimisation des index

#### Monitoring
- Surveillance des performances
- Alertes de capacité
- Logs d'erreurs
- Métriques système

---

## Tests et Validation

### Tests Automatisés

#### Script de Test Admin
```bash
# Tester toutes les fonctionnalités admin
node test-admin-system.js
```

#### Couverture des Tests
- Authentification admin
- Dashboard et statistiques
- Gestion des utilisateurs
- Modération des produits
- Suivi des commandes
- Vérification des fermes
- Modération des avis
- Notifications broadcast
- Configuration système

### Validation des Données

#### Middleware de Validation
- Express-validator sur tous les endpoints
- Validation des ObjectId MongoDB
- Sanitisation des inputs
- Vérification des permissions

#### Types de Validation
- Formats d'email et téléphone
- Longueurs de chaînes
- Plages de valeurs numériques
- Énumérations de statuts
- Dates et périodes

### Tests de Performance

#### Métriques Surveillées
- Temps de réponse des APIs
- Utilisation mémoire
- Connexions simultanées
- Débit des requêtes

#### Optimisations
- Index MongoDB optimisés
- Pagination sur toutes les listes
- Cache des requêtes fréquentes
- Compression des réponses

---

## Utilisation et Bonnes Pratiques

### Workflow Administrateur

#### Connexion et Dashboard
1. Connexion avec compte admin
2. Consultation du dashboard
3. Vérification des alertes
4. Analyse des métriques

#### Gestion Quotidienne
1. Modération des nouveaux contenus
2. Traitement des signalements
3. Suivi des commandes critiques
4. Réponse aux demandes support

#### Maintenance Hebdomadaire
1. Analyse des rapports
2. Mise à jour de la configuration
3. Nettoyage des données
4. Vérification des performances

### Sécurité et Conformité

#### Bonnes Pratiques
- Changement régulier des mots de passe
- Vérification des logs d'accès
- Sauvegarde régulière des données
- Mise à jour des dépendances

#### Conformité RGPD
- Gestion des consentements
- Droit à l'oubli
- Portabilité des données
- Transparence des traitements

---

## Support et Maintenance

### Documentation Technique
- API Reference complète
- Guides d'installation
- Procédures de déploiement
- Troubleshooting

### Monitoring et Alertes
- Surveillance 24/7
- Alertes automatiques
- Logs centralisés
- Métriques en temps réel

### Évolutions Futures
- Nouvelles fonctionnalités
- Optimisations performance
- Intégrations tierces
- Améliorations UX

---

Cette documentation couvre l'ensemble du système d'administration de GuinéeAvicole. Pour toute question technique ou demande d'évolution, contactez l'équipe de développement.
