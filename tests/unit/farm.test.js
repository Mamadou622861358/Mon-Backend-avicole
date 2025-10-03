const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../src/app');
const Farm = require('../../src/models/Farm');
const User = require('../../src/models/User');
const { createTestUser, getAuthToken } = require('../testUtils');

let mongoServer;
let testUser;
let authToken;
let testFarm;

// Données de test
const testFarmData = {
  name: 'Ferme Test',
  description: 'Une ferme de test pour les tests unitaires',
  contactPerson: {
    fullName: 'Jean Dupont',
    phone: '+224612345678',
    email: 'contact@fermetest.com',
    role: 'Propriétaire'
  },
  address: {
    street: '123 Rue de la Paix',
    city: 'Conakry',
    region: 'Conakry',
    country: 'Guinée',
    postalCode: '001',
    coordinates: [-13.7129, 9.6412]
  },
  farmType: ['poulet_de_chair', 'poules_pondeuses'],
  capacity: {
    totalBirds: 1000,
    numberOfSheds: 2,
    area: {
      value: 5000,
      unit: 'm²'
    }
  },
  status: 'actif'
};

// Avant tous les tests
beforeAll(async () => {
  // Démarrer le serveur MongoDB en mémoire
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);
  
  // Créer un utilisateur de test
  testUser = await createTestUser({
    email: 'testfarmer@example.com',
    password: 'test1234',
    role: 'farmer'
  });
  
  // Obtenir le token d'authentification
  authToken = await getAuthToken('testfarmer@example.com', 'test1234');
  
  // Créer une ferme de test
  testFarm = await Farm.create({
    ...testFarmData,
    owner: testUser._id,
    createdBy: testUser._id,
    updatedBy: testUser._id
  });
});

// Après tous les tests
afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Farm Controller', () => {
  // Test de création d'une ferme
  describe('POST /api/farms', () => {
    it('devrait créer une nouvelle ferme avec des données valides', async () => {
      const newFarmData = {
        ...testFarmData,
        name: 'Nouvelle Ferme Test',
        owner: testUser._id.toString()
      };
      
      const response = await request(app)
        .post('/api/farms')
        .set('Authorization', `Bearer ${authToken}`)
        .field('name', newFarmData.name)
        .field('description', newFarmData.description)
        .field('owner', newFarmData.owner)
        .field('contactPerson[fullName]', newFarmData.contactPerson.fullName)
        .field('contactPerson[phone]', newFarmData.contactPerson.phone)
        .field('contactPerson[email]', newFarmData.contactPerson.email)
        .field('contactPerson[role]', newFarmData.contactPerson.role)
        .field('address[street]', newFarmData.address.street)
        .field('address[city]', newFarmData.address.city)
        .field('address[region]', newFarmData.address.region)
        .field('address[country]', newFarmData.address.country)
        .field('address[postalCode]', newFarmData.address.postalCode)
        .field('address[coordinates]', JSON.stringify(newFarmData.address.coordinates))
        .field('farmType', newFarmData.farmType)
        .field('capacity[totalBirds]', newFarmData.capacity.totalBirds)
        .field('capacity[numberOfSheds]', newFarmData.capacity.numberOfSheds)
        .field('capacity[area][value]', newFarmData.capacity.area.value)
        .field('capacity[area][unit]', newFarmData.capacity.area.unit)
        .field('status', newFarmData.status);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('name', newFarmData.name);
      expect(response.body.data).toHaveProperty('owner', testUser._id.toString());
    });
    
    it('ne devrait pas créer de ferme avec des données manquantes', async () => {
      const response = await request(app)
        .post('/api/farms')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Ferme incomplète' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('errors');
    });
  });

  // Test de récupération des fermes
  describe('GET /api/farms', () => {
    it('devrait récupérer la liste des fermes avec pagination', async () => {
      const response = await request(app)
        .get('/api/farms')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ page: 1, limit: 10 });
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.pagination).toHaveProperty('page', 1);
      expect(response.body.pagination).toHaveProperty('limit', 10);
    });
    
    it('devrait filtrer les fermes par région', async () => {
      const response = await request(app)
        .get('/api/farms')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ region: 'Conakry' });
      
      expect(response.status).toBe(200);
      expect(response.body.data.every(farm => farm.address.region === 'Conakry')).toBe(true);
    });
  });

  // Test de récupération d'une ferme par ID
  describe('GET /api/farms/:id', () => {
    it('devrait récupérer une ferme par son ID', async () => {
      const response = await request(app)
        .get(`/api/farms/${testFarm._id}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('_id', testFarm._id.toString());
    });
    
    it('devrait retourner une erreur 404 si la ferme n\'existe pas', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .get(`/api/farms/${nonExistentId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(404);
    });
  });

  // Test de mise à jour d'une ferme
  describe('PUT /api/farms/:id', () => {
    it('devrait mettre à jour une ferme existante', async () => {
      const updatedData = {
        name: 'Ferme Test Modifiée',
        'contactPerson.phone': '+224612345679',
        status: 'en_construction'
      };
      
      const response = await request(app)
        .put(`/api/farms/${testFarm._id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .field('name', updatedData.name)
        .field('contactPerson[phone]', updatedData['contactPerson.phone'])
        .field('status', updatedData.status);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('name', updatedData.name);
      expect(response.body.data.contactPerson.phone).toBe(updatedData['contactPerson.phone']);
      expect(response.body.data.status).toBe(updatedData.status);
    });
    
    it('ne devrait pas permettre la mise à jour avec des données invalides', async () => {
      const response = await request(app)
        .put(`/api/farms/${testFarm._id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: '' }); // Nom vide
      
      expect(response.status).toBe(400);
    });
  });

  // Test de gestion des lots de volailles
  describe('POST /api/farms/:id/batches', () => {
    it('devrait ajouter un nouveau lot de volailles', async () => {
      const batchData = {
        action: 'add',
        batchData: {
          batchNumber: 'BATCH-001',
          poultryType: 'poulet',
          breed: 'Poulet de chair',
          quantity: 100,
          entryDate: '2023-01-15',
          ageInWeeks: 1,
          source: 'écloserie',
          status: 'en_croissance',
          notes: 'Lot de test'
        }
      };
      
      const response = await request(app)
        .post(`/api/farms/${testFarm._id}/batches`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(batchData);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.poultryBatches).toHaveLength(1);
      expect(response.body.data.poultryBatches[0]).toMatchObject({
        batchNumber: batchData.batchData.batchNumber,
        poultryType: batchData.batchData.poultryType,
        quantity: batchData.batchData.quantity
      });
    });
    
    it('devrait mettre à jour un lot de volailles existant', async () => {
      // D'abord, ajouter un lot
      const addResponse = await request(app)
        .post(`/api/farms/${testFarm._id}/batches`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          action: 'add',
          batchData: {
            batchNumber: 'BATCH-002',
            poultryType: 'poule',
            quantity: 50,
            entryDate: '2023-01-20',
            status: 'en_ponte'
          }
        });
      
      const batchId = addResponse.body.data.poultryBatches[1]._id;
      
      // Ensuite, mettre à jour le lot
      const updateData = {
        action: 'update',
        batchId,
        batchData: {
          quantity: 45,
          status: 'en_ponte',
          notes: 'Mise à jour du lot de test'
        }
      };
      
      const updateResponse = await request(app)
        .post(`/api/farms/${testFarm._id}/batches`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData);
      
      expect(updateResponse.status).toBe(200);
      expect(updateResponse.body).toHaveProperty('success', true);
      
      // Vérifier que la quantité a été mise à jour
      const updatedBatch = updateResponse.body.data.poultryBatches.find(
        b => b._id === batchId
      );
      
      expect(updatedBatch).toBeDefined();
      expect(updatedBatch.quantity).toBe(updateData.batchData.quantity);
      expect(updatedBatch.notes).toBe(updateData.batchData.notes);
    });
    
    it('devrait supprimer un lot de volailles', async () => {
      // D'abord, ajouter un lot
      const addResponse = await request(app)
        .post(`/api/farms/${testFarm._id}/batches`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          action: 'add',
          batchData: {
            batchNumber: 'BATCH-003',
            poultryType: 'poulet',
            quantity: 30,
            entryDate: '2023-02-01',
            status: 'en_croissance'
          }
        });
      
      const batchId = addResponse.body.data.poultryBatches[
        addResponse.body.data.poultryBatches.length - 1
      ]._id;
      
      // Ensuite, supprimer le lot
      const deleteResponse = await request(app)
        .post(`/api/farms/${testFarm._id}/batches`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          action: 'remove',
          batchId
        });
      
      expect(deleteResponse.status).toBe(200);
      expect(deleteResponse.body).toHaveProperty('success', true);
      
      // Vérifier que le lot a été marqué comme inactif
      const updatedFarm = await Farm.findById(testFarm._id);
      const deletedBatch = updatedFarm.poultryBatches.find(
        b => b._id.toString() === batchId
      );
      
      expect(deletedBatch.isActive).toBe(false);
    });
  });

  // Test de récupération des statistiques
  describe('GET /api/farms/:id/stats', () => {
    it('devrait récupérer les statistiques de la ferme', async () => {
      const response = await request(app)
        .get(`/api/farms/${testFarm._id}/stats`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('totalBatches');
      expect(response.body.data).toHaveProperty('activeBatches');
      expect(response.body.data).toHaveProperty('totalBirds');
      expect(response.body.data).toHaveProperty('averageMortalityRate');
      expect(response.body.data).toHaveProperty('batchesByStatus');
      expect(response.body.data).toHaveProperty('monthlyProduction');
    });
  });

  // Test de suppression (soft delete) d'une ferme
  describe('DELETE /api/farms/:id', () => {
    it('devrait désactiver une ferme (soft delete)', async () => {
      // Créer une ferme à supprimer
      const farmToDelete = await Farm.create({
        ...testFarmData,
        name: 'Ferme à supprimer',
        owner: testUser._id,
        createdBy: testUser._id,
        updatedBy: testUser._id
      });
      
      const response = await request(app)
        .delete(`/api/farms/${farmToDelete._id}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      
      // Vérifier que la ferme est marquée comme supprimée
      const deletedFarm = await Farm.findById(farmToDelete._id);
      expect(deletedFarm.isActive).toBe(false);
    });
  });

  // Test de suppression définitive d'une ferme (admin uniquement)
  describe('DELETE /api/farms/:id/permanent', () => {
    it('devrait supprimer définitivement une ferme (admin uniquement)', async () => {
      // Créer un utilisateur admin
      const adminUser = await createTestUser({
        email: 'admin@example.com',
        password: 'admin1234',
        role: 'admin'
      });
      
      const adminToken = await getAuthToken('admin@example.com', 'admin1234');
      
      // Créer une ferme à supprimer
      const farmToDelete = await Farm.create({
        ...testFarmData,
        name: 'Ferme à supprimer définitivement',
        owner: adminUser._id,
        createdBy: adminUser._id,
        updatedBy: adminUser._id
      });
      
      const response = await request(app)
        .delete(`/api/farms/${farmToDelete._id}/permanent`)
        .set('Authorization', `Bearer ${adminToken}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      
      // Vérifier que la ferme a été supprimée de la base de données
      const deletedFarm = await Farm.findById(farmToDelete._id);
      expect(deletedFarm).toBeNull();
    });
    
    it('ne devrait pas permettre la suppression définitive par un non-admin', async () => {
      // Créer une ferme à supprimer
      const farmToDelete = await Farm.create({
        ...testFarmData,
        name: 'Ferme protégée',
        owner: testUser._id,
        createdBy: testUser._id,
        updatedBy: testUser._id
      });
      
      const response = await request(app)
        .delete(`/api/farms/${farmToDelete._id}/permanent`)
        .set('Authorization', `Bearer ${authToken}`); // Token d'utilisateur non-admin
      
      expect(response.status).toBe(403);
      
      // Vérifier que la ferme n'a pas été supprimée
      const farmStillExists = await Farm.findById(farmToDelete._id);
      expect(farmStillExists).not.toBeNull();
    });
  });
});
