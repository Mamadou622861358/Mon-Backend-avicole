# Gestion des Fermes Avicoles

Ce module permet de gérer les fermes avicoles, y compris les informations sur les fermes, les lots de volailles et les statistiques associées.

## Modèle de données

### Ferme (Farm)

Une ferme représente une exploitation avicole avec les caractéristiques suivantes :

- **Informations de base** : nom, description, type de ferme, statut
- **Contact** : personne à contacter, téléphone, email
- **Adresse** : rue, ville, région, pays, code postal, coordonnées GPS
- **Capacité** : nombre total d'oiseaux, nombre de bâtiments, superficie
- **Cheptel** : liste des lots de volailles
- **Gestionnaires** : liste des utilisateurs autorisés à gérer la ferme
- **Certifications** : certifications obtenues par la ferme
- **Statistiques** : indicateurs de performance

### Lot de volailles (PoultryBatch)

Un lot représente un groupe d'oiseaux partageant des caractéristiques communes :

- **Identification** : numéro de lot, type de volaille, race
- **Quantité** : nombre d'oiseaux dans le lot
- **Suivi** : date d'entrée, âge en semaines, source
- **Statut** : en croissance, en ponte, réforme, abattu, décédé
- **Notes** : informations complémentaires

## API Endpoints

### Fermes

- `GET /api/farms` - Récupère la liste des fermes (avec pagination et filtres)
- `POST /api/farms` - Crée une nouvelle ferme
- `GET /api/farms/:id` - Récupère une ferme par son ID
- `PUT /api/farms/:id` - Met à jour une ferme existante
- `DELETE /api/farms/:id` - Désactive une ferme (soft delete)
- `DELETE /api/farms/:id/permanent` - Supprime définitivement une ferme (admin uniquement)

### Gestion des lots de volailles

- `POST /api/farms/:id/batches` - Gère les lots de volailles (ajout, mise à jour, suppression)

### Statistiques

- `GET /api/farms/:id/stats` - Récupère les statistiques d'une ferme

## Validation des données

Toutes les entrées utilisateur sont validées à l'aide de `express-validator`. Les validations incluent :

- Champs obligatoires
- Formats de données (email, téléphone, URL, etc.)
- Valeurs autorisées pour les énumérations
- Contrôle d'accès basé sur les rôles
- Vérification de l'existence des références

## Sécurité

- Toutes les routes sont protégées par authentification JWT
- Les opérations sensibles (suppression, mise à jour) nécessitent des autorisations spécifiques
- Les données sensibles sont masquées dans les réponses API
- Protection contre les attaques par injection
- Validation stricte des entrées utilisateur

## Tests

Le module est couvert par des tests unitaires et d'intégration :

- Tests de création, lecture, mise à jour et suppression de fermes
- Tests de gestion des lots de volailles
- Tests de validation des données
- Tests d'autorisation et d'authentification

Pour exécuter les tests :

```bash
npm test
```

## Exemples de requêtes

### Création d'une ferme

```http
POST /api/farms
Content-Type: multipart/form-data
Authorization: Bearer <token>

name=Ferme Test
description=Une ferme de test
owner=60d21b4667d0d8992e610c85
contactPerson[fullName]=Jean Dupont
contactPerson[phone]=+224612345678
contactPerson[email]=contact@example.com
address[street]=123 Rue de la Paix
address[city]=Conakry
address[region]=Conakry
address[country]=Guinée
address[postalCode]=001
farmType[]=poulet_de_chair
farmType[]=poules_pondeuses
capacity[totalBirds]=1000
capacity[numberOfSheds]=2
capacity[area][value]=5000
capacity[area][unit]=m²
```

### Ajout d'un lot de volailles

```http
POST /api/farms/60d21b4667d0d8992e610c85/batches
Content-Type: application/json
Authorization: Bearer <token>

{
  "action": "add",
  "batchData": {
    "batchNumber": "BATCH-001",
    "poultryType": "poulet",
    "breed": "Poulet de chair",
    "quantity": 100,
    "entryDate": "2023-01-15",
    "ageInWeeks": 1,
    "source": "écloserie",
    "status": "en_croissance",
    "notes": "Lot de test"
  }
}
```

## Gestion des erreurs

Le module renvoie des réponses d'erreur structurées au format JSON :

```json
{
  "success": false,
  "message": "Message d'erreur",
  "errors": [
    {
      "field": "champ1",
      "message": "Message d'erreur spécifique",
      "value": "valeur invalide"
    }
  ]
}
```

## Journalisation

Les actions importantes sont journalisées pour le suivi et l'audit :

- Création, mise à jour et suppression de fermes
- Gestion des lots de volailles
- Échecs d'authentification
- Erreurs critiques

## Évolutions futures

- Intégration avec un système de géolocalisation avancé
- Tableau de bord en temps réel avec WebSockets
- Notifications pour les événements importants
- Export des données au format Excel/PDF
- API pour l'import/export de données

## Licence

Ce projet est sous licence [MIT](LICENSE).
