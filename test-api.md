# 🧪 Tests de l'API GuinéeAvicole

## Prérequis

- Serveur backend démarré sur le port 5000
- Base de données MongoDB accessible
- Données de seed chargées

## Tests de Base

### 1. Santé de l'API

```bash
# Test de santé
Invoke-WebRequest -Uri "http://localhost:5000/health" -Method GET

# Réponse attendue : Status 200, API opérationnelle
```

### 2. Endpoint racine

```bash
# Informations de l'API
Invoke-WebRequest -Uri "http://localhost:5000/" -Method GET

# Réponse attendue : Liste des endpoints disponibles
```

### 3. Produits (sans authentification)

```bash
# Liste des produits
Invoke-WebRequest -Uri "http://localhost:5000/api/products" -Method GET

# Statistiques des produits
Invoke-WebRequest -Uri "http://localhost:5000/api/products/stats" -Method GET

# Réponse attendue : 4 produits créés par le seed
```

### 4. Authentification

```bash
# Connexion admin
$body = @{
    email = "admin@guineeavicole.com"
    password = "Admin123!"
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:5000/api/auth/login" -Method POST -ContentType "application/json" -Body $body

# Réponse attendue : Token JWT + informations utilisateur
```

### 5. Produits avec authentification

```bash
# Récupérer le token de la réponse précédente
$token = "VOTRE_TOKEN_ICI"

# Créer un produit (nécessite un producteur)
$productBody = @{
    name = "Test Produit"
    description = "Description de test pour le produit"
    category = "poulets"
    price = 15000
    unit = "unité"
    stock = 10
    farm = "ID_DE_LA_FERME"
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:5000/api/products" -Method POST -ContentType "application/json" -Body $productBody -Headers @{Authorization = "Bearer $token"}
```

## Utilisateurs de Test Disponibles

### Admin

- Email: `admin@guineeavicole.com`
- Mot de passe: `Admin123!`
- Rôle: `admin`

### Producteur

- Email: `mamadou.diallo@ferme.com`
- Mot de passe: `Test123!`
- Rôle: `producteur`

### Client

- Email: `aissatou.sow@client.com`
- Mot de passe: `Test123!`
- Rôle: `client`

## Données de Test

### Produits

- Poulets de chair (25,000 GNF)
- Poussins d'un jour (5,000 GNF)
- Œufs frais (1,500 GNF/dozen)
- Aliment pour poulets (45,000 GNF/sac)

### Fermes

- Ferme Avicole Diallo (Conakry)
- Ferme Avicole Camara (Kankan)
- Ferme Avicole Bah (Kindia)

## Tests de Validation

### 1. Création de produit invalide

```bash
$invalidProduct = @{
    name = "A"  # Trop court
    description = "Court"  # Trop court
    price = -100  # Prix négatif
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:5000/api/products" -Method POST -ContentType "application/json" -Body $invalidProduct

# Réponse attendue : Status 400, erreurs de validation
```

### 2. Authentification invalide

```bash
$invalidAuth = @{
    email = "email-invalide"
    password = "123"  # Trop court
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:5000/api/auth/login" -Method POST -ContentType "application/json" -Body $invalidAuth

# Réponse attendue : Status 400, erreurs de validation
```

## Tests de Performance

### 1. Pagination

```bash
# Première page
Invoke-WebRequest -Uri "http://localhost:5000/api/products?page=1&limit=2" -Method GET

# Deuxième page
Invoke-WebRequest -Uri "http://localhost:5000/api/products?page=2&limit=2" -Method GET
```

### 2. Filtres

```bash
# Par catégorie
Invoke-WebRequest -Uri "http://localhost:5000/api/products?category=poulets" -Method GET

# Par prix
Invoke-WebRequest -Uri "http://localhost:5000/api/products?minPrice=10000&maxPrice=30000" -Method GET

# En stock uniquement
Invoke-WebRequest -Uri "http://localhost:5000/api/products?inStock=true" -Method GET
```

## Tests de Sécurité

### 1. Accès non autorisé

```bash
# Essayer d'accéder à un endpoint protégé sans token
Invoke-WebRequest -Uri "http://localhost:5000/api/products" -Method POST -ContentType "application/json" -Body "{}"

# Réponse attendue : Status 401, authentification requise
```

### 2. Token invalide

```bash
# Utiliser un token invalide
Invoke-WebRequest -Uri "http://localhost:5000/api/products" -Method POST -ContentType "application/json" -Body "{}" -Headers @{Authorization = "Bearer token-invalide"}

# Réponse attendue : Status 401, token invalide
```

## Vérification des Logs

Pendant les tests, vérifiez les logs du serveur pour :

- Requêtes HTTP reçues
- Erreurs de validation
- Erreurs de base de données
- Erreurs JWT

## Résultats Attendus

✅ **Tests de base** : Tous les endpoints répondent correctement
✅ **Authentification** : Connexion réussie avec génération de tokens
✅ **Validation** : Erreurs appropriées pour données invalides
✅ **Sécurité** : Accès refusé aux endpoints protégés
✅ **Données** : Produits, fermes et utilisateurs correctement créés
✅ **Performance** : Pagination et filtres fonctionnels
