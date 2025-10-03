const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Product = require('../../src/models/Product');
const Farm = require('../../src/models/Farm');
const Review = require('../../src/models/Review');
const { signToken } = require('../../src/utils/auth');

// Variables globales
let mongoServer;
let testUser;
let testAdmin;
let testProduct;
let testFarm;
let testReview;
let userToken;
let adminToken;

// Données de test
const testUserData = {
  nom: 'Test',
  prenom: 'User',
  email: 'user@test.com',
  password: 'password123',
  telephone: '1234567890',
  adresse: {
    rue: '123 Test St',
    codePostal: '12345',
    ville: 'Testville'
  },
  role: 'user'
};

const testAdminData = {
  nom: 'Admin',
  prenom: 'User',
  email: 'admin@test.com',
  password: 'admin123',
  telephone: '0987654321',
  adresse: {
    rue: '456 Admin St',
    codePostal: '54321',
    ville: 'Adminville'
  },
  role: 'admin'
};

// Hooks de test
before(async () => {
  // Démarrer un serveur MongoDB en mémoire pour les tests
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  // Se connecter à la base de données de test
  await mongoose.connect(mongoUri);
  
  // Créer les utilisateurs de test
  testUser = await User.create(testUserData);
  testAdmin = await User.create(testAdminData);
  
  // Générer des tokens JWT pour l'authentification
  userToken = signToken(testUser._id);
  adminToken = signToken(testAdmin._id);
  
  // Créer une ferme de test
  testFarm = await Farm.create({
    nom: 'Test Farm',
    description: 'Une ferme de test',
    adresse: {
      rue: '123 Farm St',
      codePostal: '12345',
      ville: 'Farmville'
    },
    proprietaire: testUser._id,
    produits: []
  });
  
  // Créer un produit de test
  testProduct = await Product.create({
    nom: 'Test Product',
    description: 'Un produit de test',
    prix: 9.99,
    quantite: 100,
    categorie: 'Légumes',
    ferme: testFarm._id,
    images: []
  });
  
  // Créer un avis de test
  testReview = await Review.create({
    rating: 5,
    comment: 'Excellent produit!',
    targetType: 'Product',
    targetId: testProduct._id,
    author: testUser._id,
    status: 'approved'
  });
});

after(async () => {
  // Nettoyer après les tests
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Review Routes', () => {
  describe('POST /api/reviews', () => {
    it('devrait créer un nouvel avis avec authentification', async () => {
      const reviewData = {
        rating: 4,
        comment: 'Très bon produit',
        targetType: 'Product',
        targetId: testProduct._id
      };
      
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${userToken}`)
        .send(reviewData)
        .expect('Content-Type', /json/)
        .expect(201);
      
      expect(res.body.success).to.be.true;
      expect(res.body.data.rating).to.equal(4);
      expect(res.body.data.comment).to.equal('Très bon produit');
      expect(res.body.data.status).to.equal('pending');
      
      // Vérifier que l'avis a bien été créé dans la base de données
      const review = await Review.findById(res.body.data._id);
      expect(review).to.not.be.null;
      expect(review.rating).to.equal(4);
    });
    
    it('ne devrait pas créer un avis sans authentification', async () => {
      const reviewData = {
        rating: 5,
        comment: 'Produit incroyable',
        targetType: 'Product',
        targetId: testProduct._id
      };
      
      const res = await request(app)
        .post('/api/reviews')
        .send(reviewData)
        .expect('Content-Type', /json/)
        .expect(401);
      
      expect(res.body.success).to.be.false;
      expect(res.body.message).to.include('Non autorisé');
    });
  });
  
  describe('GET /api/reviews/:targetType/:targetId', () => {
    it('devrait récupérer les avis pour une cible spécifique', async () => {
      const res = await request(app)
        .get(`/api/reviews/Product/${testProduct._id}`)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body.success).to.be.true;
      expect(res.body.data).to.be.an('array');
      expect(res.body.data.length).to.be.greaterThan(0);
      expect(res.body.pagination).to.be.an('object');
    });
    
    it('devrait retourner une erreur pour un type de cible invalide', async () => {
      const res = await request(app)
        .get(`/api/reviews/InvalidType/${testProduct._id}`)
        .expect('Content-Type', /json/)
        .expect(400);
      
      expect(res.body.success).to.be.false;
      expect(res.body.message).to.include('Type de cible invalide');
    });
  });
  
  describe('PUT /api/reviews/:id', () => {
    it('devrait mettre à jour un avis existant', async () => {
      // Créer un nouvel avis à mettre à jour
      const review = await Review.create({
        rating: 3,
        comment: 'Avis à mettre à jour',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id,
        status: 'approved'
      });
      
      const updatedData = {
        rating: 4,
        comment: 'Avis mis à jour',
        status: 'approved'
      };
      
      const res = await request(app)
        .put(`/api/reviews/${review._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(updatedData)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body.success).to.be.true;
      expect(res.body.data.rating).to.equal(4);
      expect(res.body.data.comment).to.equal('Avis mis à jour');
      
      // Vérifier que l'avis a bien été mis à jour dans la base de données
      const updatedReview = await Review.findById(review._id);
      expect(updatedReview.rating).to.equal(4);
      expect(updatedReview.comment).to.equal('Avis mis à jour');
    });
    
    it('ne devrait pas permettre à un autre utilisateur de mettre à jour un avis', async () => {
      // Créer un autre utilisateur
      const otherUser = await User.create({
        nom: 'Other',
        prenom: 'User',
        email: 'other@test.com',
        password: 'password123',
        telephone: '1122334455',
        adresse: {
          rue: '789 Other St',
          codePostal: '67890',
          ville: 'Otherville'
        },
        role: 'user'
      });
      
      const otherUserToken = signToken(otherUser._id);
      
      // Tenter de mettre à jour l'avis avec un autre utilisateur
      const res = await request(app)
        .put(`/api/reviews/${testReview._id}`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ comment: 'Modification non autorisée' })
        .expect('Content-Type', /json/)
        .expect(403);
      
      expect(res.body.success).to.be.false;
      expect(res.body.message).to.include('Non autorisé');
    });
  });
  
  describe('DELETE /api/reviews/:id', () => {
    it('devrait supprimer un avis existant', async () => {
      // Créer un nouvel avis à supprimer
      const review = await Review.create({
        rating: 2,
        comment: 'Avis à supprimer',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id,
        status: 'approved'
      });
      
      const res = await request(app)
        .delete(`/api/reviews/${review._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body.success).to.be.true;
      
      // Vérifier que l'avis a bien été supprimé de la base de données
      const deletedReview = await Review.findById(review._id);
      expect(deletedReview).to.be.null;
    });
    
    it('devrait permettre à un administrateur de supprimer n\'importe quel avis', async () => {
      // Créer un nouvel avis à supprimer par l'admin
      const review = await Review.create({
        rating: 1,
        comment: 'Avis inapproprié',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id,
        status: 'approved'
      });
      
      const res = await request(app)
        .delete(`/api/reviews/${review._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body.success).to.be.true;
      
      // Vérifier que l'avis a bien été supprimé de la base de données
      const deletedReview = await Review.findById(review._id);
      expect(deletedReview).to.be.null;
    });
  });
  
  describe('POST /api/reviews/:id/flag', () => {
    it('devrait signaler un avis inapproprié', async () => {
      // Créer un nouvel avis à signaler
      const review = await Review.create({
        rating: 1,
        comment: 'Avis inapproprié',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id,
        status: 'approved'
      });
      
      const flagData = {
        reason: 'Contenu inapproprié',
        details: 'Ce commentaire contient du langage offensant.'
      };
      
      const res = await request(app)
        .post(`/api/reviews/${review._id}/flag`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(flagData)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body.success).to.be.true;
      
      // Vérifier que l'avis a bien été signalé dans la base de données
      const flaggedReview = await Review.findById(review._id);
      expect(flaggedReview.flags.length).to.equal(1);
      expect(flaggedReview.flags[0].reason).to.equal('Contenu inapproprié');
      expect(flaggedReview.flags[0].status).to.equal('pending');
    });
  });
  
  describe('Admin Routes', () => {
    describe('GET /api/reviews/admin/all', () => {
      it('devrait récupérer tous les avis (admin seulement)', async () => {
        const res = await request(app)
          .get('/api/reviews/admin/all')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect('Content-Type', /json/)
          .expect(200);
        
        expect(res.body.success).to.be.true;
        expect(res.body.data).to.be.an('array');
        expect(res.body.pagination).to.be.an('object');
      });
      
      it('ne devrait pas permettre à un utilisateur non admin de voir tous les avis', async () => {
        const res = await request(app)
          .get('/api/reviews/admin/all')
          .set('Authorization', `Bearer ${userToken}`)
          .expect('Content-Type', /json/)
          .expect(403);
        
        expect(res.body.success).to.be.false;
        expect(res.body.message).to.include('Non autorisé');
      });
    });
    
    describe('PUT /api/reviews/admin/:id/status', () => {
      it('devrait mettre à jour le statut d\'un avis (admin seulement)', async () => {
        // Créer un nouvel avis en attente de modération
        const review = await Review.create({
          rating: 3,
          comment: 'Avis en attente de modération',
          targetType: 'Product',
          targetId: testProduct._id,
          author: testUser._id,
          status: 'pending'
        });
        
        const statusData = {
          status: 'approved',
          moderationNotes: 'Avis approuvé par l\'administrateur'
        };
        
        const res = await request(app)
          .put(`/api/reviews/admin/${review._id}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(statusData)
          .expect('Content-Type', /json/)
          .expect(200);
        
        expect(res.body.success).to.be.true;
        expect(res.body.data.status).to.equal('approved');
        
        // Vérifier que le statut a bien été mis à jour dans la base de données
        const updatedReview = await Review.findById(review._id);
        expect(updatedReview.status).to.equal('approved');
        expect(updatedReview.moderationNotes).to.equal('Avis approuvé par l\'administrateur');
      });
    });
  });
});
