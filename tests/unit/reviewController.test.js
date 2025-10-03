const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { expect } = require('chai');
const sinon = require('sinon');
const reviewController = require('../../src/controllers/reviewController');
const Review = require('../../src/models/Review');
const User = require('../../src/models/User');
const Product = require('../../src/models/Product');
const Farm = require('../../src/models/Farm');

// Variables globales
let mongoServer;
let testUser;
let testProduct;
let testFarm;
let testReview;

// Données de test
const testUserData = {
  nom: 'Test',
  prenom: 'User',
  email: 'test@example.com',
  password: 'password123',
  telephone: '1234567890',
  adresse: {
    rue: '123 Test St',
    codePostal: '12345',
    ville: 'Testville'
  },
  role: 'user'
};

const testFarmData = {
  nom: 'Test Farm',
  description: 'Une ferme de test',
  adresse: {
    rue: '123 Farm St',
    codePostal: '12345',
    ville: 'Farmville'
  },
  proprietaire: null, // Sera défini après la création de l'utilisateur
  produits: []
};

const testProductData = {
  nom: 'Test Product',
  description: 'Un produit de test',
  prix: 9.99,
  quantite: 100,
  categorie: 'Légumes',
  ferme: null, // Sera défini après la création de la ferme
  images: []
};

const testReviewData = {
  rating: 5,
  comment: 'Excellent produit!',
  targetType: 'Product',
  targetId: null, // Sera défini après la création du produit
  author: null, // Sera défini après la création de l'utilisateur
  status: 'pending'
};

// Hooks de test
before(async () => {
  // Démarrer un serveur MongoDB en mémoire pour les tests
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  // Se connecter à la base de données de test
  await mongoose.connect(mongoUri);
  
  // Créer un utilisateur de test
  testUser = await User.create(testUserData);
  
  // Mettre à jour les données de test avec l'ID de l'utilisateur
  testFarmData.proprietaire = testUser._id;
  
  // Créer une ferme de test
  testFarm = await Farm.create(testFarmData);
  
  // Mettre à jour les données du produit avec l'ID de la ferme
  testProductData.ferme = testFarm._id;
  
  // Créer un produit de test
  testProduct = await Product.create(testProductData);
  
  // Mettre à jour les données de l'avis avec les IDs
  testReviewData.targetId = testProduct._id;
  testReviewData.author = testUser._id;
  
  // Créer un avis de test
  testReview = await Review.create(testReviewData);
});

after(async () => {
  // Nettoyer après les tests
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Review Controller', () => {
  describe('createReview', () => {
    it('devrait créer un nouvel avis', async () => {
      const req = {
        body: {
          rating: 4,
          comment: 'Très bon produit',
          targetType: 'Product',
          targetId: testProduct._id
        },
        user: { id: testUser._id }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.createReview(req, res);
      
      expect(res.status.calledWith(201)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.true;
      expect(responseData.data.rating).to.equal(4);
      expect(responseData.data.comment).to.equal('Très bon produit');
      expect(responseData.data.status).to.equal('pending');
      
      // Vérifier que l'avis a bien été créé dans la base de données
      const review = await Review.findById(responseData.data._id);
      expect(review).to.not.be.null;
      expect(review.rating).to.equal(4);
    });
    
    it('ne devrait pas créer un avis avec une note invalide', async () => {
      const req = {
        body: {
          rating: 6, // Note invalide (doit être entre 1 et 5)
          comment: 'Produit correct',
          targetType: 'Product',
          targetId: testProduct._id
        },
        user: { id: testUser._id }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.createReview(req, res);
      
      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.false;
      expect(responseData.message).to.include('Validation failed');
    });
  });
  
  describe('getReviewsByTarget', () => {
    it('devrait récupérer les avis pour une cible spécifique', async () => {
      const req = {
        params: {
          targetType: 'Product',
          targetId: testProduct._id
        },
        query: {}
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.getReviewsByTarget(req, res);
      
      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.true;
      expect(responseData.data).to.be.an('array');
      expect(responseData.data.length).to.be.greaterThan(0);
      expect(responseData.pagination).to.be.an('object');
    });
  });
  
  describe('updateReview', () => {
    it('devrait mettre à jour un avis existant', async () => {
      const updatedComment = 'Commentaire mis à jour';
      
      const req = {
        params: { id: testReview._id },
        body: {
          comment: updatedComment,
          rating: 4
        },
        user: { id: testUser._id }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.updateReview(req, res);
      
      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.true;
      expect(responseData.data.comment).to.equal(updatedComment);
      expect(responseData.data.rating).to.equal(4);
      
      // Vérifier que l'avis a bien été mis à jour dans la base de données
      const updatedReview = await Review.findById(testReview._id);
      expect(updatedReview.comment).to.equal(updatedComment);
      expect(updatedReview.rating).to.equal(4);
    });
  });
  
  describe('deleteReview', () => {
    it('devrait supprimer un avis existant', async () => {
      // Créer un nouvel avis à supprimer
      const reviewToDelete = await Review.create({
        rating: 3,
        comment: 'Avis à supprimer',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id
      });
      
      const req = {
        params: { id: reviewToDelete._id },
        user: { id: testUser._id }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.deleteReview(req, res);
      
      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.true;
      
      // Vérifier que l'avis a bien été supprimé de la base de données
      const deletedReview = await Review.findById(reviewToDelete._id);
      expect(deletedReview).to.be.null;
    });
  });
  
  describe('flagReview', () => {
    it('devrait signaler un avis inapproprié', async () => {
      // Créer un nouvel avis à signaler
      const reviewToFlag = await Review.create({
        rating: 1,
        comment: 'Avis inapproprié',
        targetType: 'Product',
        targetId: testProduct._id,
        author: testUser._id
      });
      
      const req = {
        params: { id: reviewToFlag._id },
        body: {
          reason: 'Contenu inapproprié',
          details: 'Ce commentaire contient du langage offensant.'
        },
        user: { id: testUser._id }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await reviewController.flagReview(req, res);
      
      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const responseData = res.json.firstCall.args[0];
      expect(responseData.success).to.be.true;
      
      // Vérifier que l'avis a bien été signalé
      const flaggedReview = await Review.findById(reviewToFlag._id);
      expect(flaggedReview.flags.length).to.equal(1);
      expect(flaggedReview.flags[0].reason).to.equal('Contenu inapproprié');
      expect(flaggedReview.flags[0].status).to.equal('pending');
    });
  });
});
