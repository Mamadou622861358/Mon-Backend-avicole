/**
 * Tests unitaires pour le modèle User
 */

const mongoose = require("mongoose");
const User = require("../../src/models/User");

// Configuration des tests
const testDbUri = "mongodb://localhost:27017/guinee_avicole_test";

describe("🧪 Tests unitaires - Modèle User", () => {
  beforeAll(async () => {
    await mongoose.connect(testDbUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  describe("Création d'utilisateur", () => {
    it("devrait créer un utilisateur client valide", async () => {
      const userData = {
        firstName: "Mamadou",
        lastName: "Diallo",
        email: "mamadou.diallo@test.com",
        phone: "22412345678",
        password: "Test123!",
        city: "Conakry",
        district: "Kaloum",
        role: "client",
      };

      const user = new User(userData);
      await user.save();

      expect(user._id).toBeDefined();
      expect(user.email).toBe(userData.email);
      expect(user.role).toBe("client");
      expect(user.password).not.toBe(userData.password); // Doit être hashé
      expect(user.fullName).toBe("Mamadou Diallo");
    });

    it("devrait créer un utilisateur producteur avec nom de ferme", async () => {
      const userData = {
        firstName: "Fatou",
        lastName: "Camara",
        email: "fatou.camara@test.com",
        phone: "22487654321",
        password: "Test123!",
        city: "Kankan",
        district: "Kankan",
        role: "producteur",
        farmName: "Ferme Avicole Camara",
      };

      const user = new User(userData);
      await user.save();

      expect(user.role).toBe("producteur");
      expect(user.farmName).toBe("Ferme Avicole Camara");
    });
  });

  describe("Validation des données", () => {
    it("devrait rejeter un utilisateur sans email", async () => {
      const userData = {
        firstName: "Test",
        lastName: "User",
        phone: "22412345678",
        password: "Test123!",
        city: "Test",
        district: "Test",
      };

      const user = new User(userData);

      try {
        await user.save();
        fail("L'utilisateur aurait dû être rejeté");
      } catch (error) {
        expect(error.errors.email).toBeDefined();
      }
    });

    it("devrait rejeter un utilisateur avec un mot de passe trop court", async () => {
      const userData = {
        firstName: "Test",
        lastName: "User",
        email: "test@test.com",
        phone: "22412345678",
        password: "123",
        city: "Test",
        district: "Test",
      };

      const user = new User(userData);

      try {
        await user.save();
        fail("L'utilisateur aurait dû être rejeté");
      } catch (error) {
        expect(error.errors.password).toBeDefined();
      }
    });
  });

  describe("Méthodes du modèle", () => {
    let user;

    beforeEach(async () => {
      user = new User({
        firstName: "Test",
        lastName: "User",
        email: "test@test.com",
        phone: "22412345678",
        password: "Test123!",
        city: "Test",
        district: "Test",
      });
      await user.save();
    });

    it("devrait comparer correctement les mots de passe", async () => {
      const isCorrect = await user.comparePassword("Test123!");
      const isIncorrect = await user.comparePassword("WrongPassword");

      expect(isCorrect).toBe(true);
      expect(isIncorrect).toBe(false);
    });

    it("devrait générer des tokens JWT", () => {
      const accessToken = user.generateAccessToken();
      const refreshToken = user.generateRefreshToken();

      expect(accessToken).toBeDefined();
      expect(refreshToken).toBeDefined();
      expect(typeof accessToken).toBe("string");
      expect(typeof refreshToken).toBe("string");
    });

    it("devrait vérifier si le mot de passe a été changé", () => {
      const result = user.changedPasswordAfter(Date.now() / 1000);
      expect(typeof result).toBe("boolean");
    });
  });
});
