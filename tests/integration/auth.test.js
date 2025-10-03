/**
 * Tests d'intégration pour l'authentification
 */

const request = require("supertest");
const mongoose = require("mongoose");
const express = require("express");
const authRoutes = require("../../src/routes/auth");

const testDbUri = "mongodb://localhost:27017/guinee_avicole_test";

describe("🔐 Tests d'authentification", () => {
  let app, server;

  const testUser = {
    firstName: "Mamadou",
    lastName: "Diallo",
    email: "mamadou.diallo@test.com",
    phone: "22412345678",
    password: "Test123!",
    city: "Conakry",
    district: "Kaloum",
    role: "client",
  };

  beforeAll(async () => {
    // Connexion à la base de test
    await mongoose.connect(testDbUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    // Créer une application Express de test
    app = express();
    app.use(express.json());
    app.use("/api/auth", authRoutes);

    // Démarrer le serveur sur un port différent
    server = app.listen(0);
  });

  afterAll(async () => {
    // Fermer le serveur et la connexion MongoDB
    await server.close();
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Nettoyer la base de données
    await mongoose.connection.db.dropDatabase();
  });

  describe("POST /api/auth/register", () => {
    it("devrait créer un nouvel utilisateur client avec succès", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send(testUser)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(testUser.email);
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      // Créer un utilisateur pour les tests de connexion
      const User = require("../../src/models/User");
      await User.create(testUser);
    });

    it("devrait connecter un utilisateur avec des identifiants valides", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(testUser.email);
    });
  });
});
