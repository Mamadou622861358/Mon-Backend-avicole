/**
 * Script de seed pour peupler la base de données
 * Crée des utilisateurs, fermes et produits de test
 */

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Farm = require("../models/Farm");
const Product = require("../models/Product");
const Order = require("../models/Order");
const config = require("../config");

// Données de test
const seedData = {
  users: [
    {
      firstName: "Mamadou",
      lastName: "Diallo",
      email: "mamadou.diallo@ferme.com",
      phone: "22412345678",
      password: "Test123!",
      city: "Conakry",
      district: "Kaloum",
      role: "producteur",
      farmName: "Ferme Avicole Diallo",
    },
    {
      firstName: "Fatou",
      lastName: "Camara",
      email: "fatou.camara@ferme.com",
      phone: "22487654321",
      password: "Test123!",
      city: "Kankan",
      district: "Kankan",
      role: "producteur",
      farmName: "Ferme Avicole Camara",
    },
    {
      firstName: "Ibrahima",
      lastName: "Bah",
      email: "ibrahima.bah@ferme.com",
      phone: "22411111111",
      password: "Test123!",
      city: "Kindia",
      district: "Kindia",
      role: "producteur",
      farmName: "Ferme Avicole Bah",
    },
    {
      firstName: "Aissatou",
      lastName: "Sow",
      email: "aissatou.sow@client.com",
      phone: "22422222222",
      password: "Test123!",
      city: "Conakry",
      district: "Ratoma",
      role: "client",
    },
    {
      firstName: "Ousmane",
      lastName: "Barry",
      email: "ousmane.barry@client.com",
      phone: "22433333333",
      password: "Test123!",
      city: "Conakry",
      district: "Dixinn",
      role: "client",
    },
    {
      firstName: "Admin",
      lastName: "System",
      email: "admin@guineeavicole.com",
      phone: "22400000000",
      password: "Admin123!",
      city: "Conakry",
      district: "Kaloum",
      role: "admin",
    },
  ],
  farms: [
    {
      name: "Ferme Avicole Diallo",
      description:
        "Ferme spécialisée dans l'élevage de poulets de chair et pondeuses",
      type: "mixte",
      size: 5000,
      sizeUnit: "m2",
      location: {
        address: "Route de Donka",
        city: "Conakry",
        district: "Kaloum",
      },
      contact: {
        phone: "22412345678",
        email: "mamadou.diallo@ferme.com",
      },
    },
    {
      name: "Ferme Avicole Camara",
      description: "Ferme moderne avec équipements de pointe pour l'élevage",
      type: "poulets",
      size: 3000,
      sizeUnit: "m2",
      location: {
        address: "Quartier Kankan Centre",
        city: "Kankan",
        district: "Kankan",
      },
      contact: {
        phone: "22487654321",
        email: "fatou.camara@ferme.com",
      },
    },
    {
      name: "Ferme Avicole Bah",
      description: "Ferme traditionnelle avec méthodes d'élevage naturelles",
      type: "oeufs",
      size: 2000,
      sizeUnit: "m2",
      location: {
        address: "Route de Kindia",
        city: "Kindia",
        district: "Kindia",
      },
      contact: {
        phone: "22411111111",
        email: "ibrahima.bah@ferme.com",
      },
    },
  ],
  products: [
    {
      name: "Poulets de chair",
      description:
        "Poulets de chair élevés en plein air, nourris aux grains naturels",
      category: "poulets",
      price: 25000,
      currency: "GNF",
      unit: "unité",
      stock: 50,
      minStock: 10,
      tags: ["bio", "plein air", "grain naturel"],
      specifications: {
        weight: 2.5,
        age: 45,
        breed: "Cobb 500",
        feedType: "Grain naturel",
        origin: "Élevage local",
      },
    },
    {
      name: "Poussins d'un jour",
      description: "Poussins vaccinés et en bonne santé, prêts pour l'élevage",
      category: "poussins",
      price: 5000,
      currency: "GNF",
      unit: "unité",
      stock: 200,
      minStock: 50,
      tags: ["vaccinés", "sains", "élevage"],
      specifications: {
        age: 1,
        breed: "Cobb 500",
        origin: "Couvoir certifié",
      },
    },
    {
      name: "Œufs frais",
      description: "Œufs frais de pondeuses élevées en plein air",
      category: "oeufs",
      price: 1500,
      currency: "GNF",
      unit: "dozen",
      stock: 100,
      minStock: 20,
      tags: ["frais", "plein air", "naturel"],
      specifications: {
        weight: 0.06,
        origin: "Pondeuses locales",
      },
    },
    {
      name: "Aliment pour poulets",
      description: "Aliment complet et équilibré pour tous types de poulets",
      category: "aliments",
      price: 45000,
      currency: "GNF",
      unit: "sac",
      stock: 30,
      minStock: 5,
      tags: ["complet", "équilibré", "qualité"],
      specifications: {
        weight: 25,
        feedType: "Aliment complet",
        origin: "Usine locale",
      },
    },
  ],
};

async function seedDatabase() {
  try {
    console.log("🌱 Début du seeding de la base de données...");

    // Connexion à MongoDB
    await mongoose.connect(config.mongodb.uri, config.mongodb.options);
    console.log("✅ Connecté à MongoDB");

    // Nettoyer la base de données
    await Promise.all([
      User.deleteMany({}),
      Farm.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
    console.log("🧹 Base de données nettoyée");

    // Créer les utilisateurs
    console.log("👥 Création des utilisateurs...");
    const users = [];
    for (const userData of seedData.users) {
      const user = new User(userData);
      await user.save();
      users.push(user);
      console.log(`✅ Utilisateur créé: ${user.firstName} ${user.lastName}`);
    }

    // Créer les fermes
    console.log("🏡 Création des fermes...");
    const farms = [];
    for (let i = 0; i < seedData.farms.length; i++) {
      const farmData = seedData.farms[i];
      const owner = users.find((u) => u.email === farmData.contact.email);

      if (owner) {
        const farm = new Farm({
          ...farmData,
          owner: owner._id,
        });
        await farm.save();
        farms.push(farm);
        console.log(`✅ Ferme créée: ${farm.name}`);
      }
    }

    // Créer les produits
    console.log("🥚 Création des produits...");
    const products = [];
    for (let i = 0; i < seedData.products.length; i++) {
      const productData = seedData.products[i];
      const producer = users.find((u) => u.role === "producteur");
      const farm = farms[0]; // Utiliser la première ferme pour simplifier

      if (producer && farm) {
        const product = new Product({
          ...productData,
          producer: producer._id,
          farm: farm._id,
        });
        await product.save();
        products.push(product);
        console.log(`✅ Produit créé: ${product.name}`);
      }
    }

    // Créer quelques commandes de test
    console.log("📦 Création des commandes de test...");
    const customer = users.find((u) => u.role === "client");
    if (customer && products.length > 0) {
      const order = new Order({
        customer: customer._id,
        items: [
          {
            product: products[0]._id,
            quantity: 2,
            unitPrice: products[0].price,
            totalPrice: products[0].price * 2,
          },
        ],
        subtotal: products[0].price * 2,
        tax: 0,
        shippingCost: 5000,
        totalAmount: products[0].price * 2 + 5000,
        paymentMethod: "cod",
        shippingAddress: {
          firstName: customer.firstName,
          lastName: customer.lastName,
          address: "123 Rue Test",
          city: customer.city,
          district: customer.district,
          phone: customer.phone,
        },
        status: "confirmed",
        paymentStatus: "pending",
      });
      await order.save();
      console.log(`✅ Commande créée: ${order.orderNumber}`);
    }

    console.log("🎉 Seeding terminé avec succès !");
    console.log(`📊 Statistiques:`);
    console.log(`   - Utilisateurs: ${users.length}`);
    console.log(`   - Fermes: ${farms.length}`);
    console.log(`   - Produits: ${products.length}`);
    console.log(`   - Commandes: 1`);
  } catch (error) {
    console.error("❌ Erreur lors du seeding:", error);
  } finally {
    await mongoose.connection.close();
    console.log("🔌 Connexion MongoDB fermée");
  }
}

// Exécuter le script si appelé directement
if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
