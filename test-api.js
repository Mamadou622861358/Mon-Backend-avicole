const axios = require("axios");

async function testAuth() {
  try {
    console.log("Test de l'API d'authentification...");

    // Test d'inscription
    const registerData = {
      firstName: "Test",
      lastName: "User",
      email: "test2@example.com",
      phone: "224123456790",
      password: "Test123!",
      city: "Conakry",
      district: "Kaloum",
      role: "client",
    };

    console.log("Tentative d'inscription...");
    const registerResponse = await axios.post(
      "http://localhost:5000/api/auth/register",
      registerData
    );
    console.log("Inscription réussie:", registerResponse.data);

    // Test de connexion
    const loginData = {
      email: "test2@example.com",
      password: "Test123!",
    };

    console.log("Tentative de connexion...");
    const loginResponse = await axios.post(
      "http://localhost:5000/api/auth/login",
      loginData
    );
    console.log("Connexion réussie:", loginResponse.data);
  } catch (error) {
    console.error("Erreur complète:", error);
    if (error.response) {
      console.error("Status:", error.response.status);
      console.error("Data:", error.response.data);
    } else if (error.request) {
      console.error("Pas de réponse du serveur");
    } else {
      console.error("Erreur de configuration:", error.message);
    }
  }
}

testAuth();
