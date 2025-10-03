const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

// Import des modèles
const User = require("../models/User");
const Farm = require("../models/Farm");
const { IndustrialProject } = require("../models/Service");
const Review = require("../models/Review");
const { Conversation, Message } = require("../models/Chat");

// Connexion à MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/guinee-avicole"
    );
    console.log("✅ Connexion MongoDB réussie");
  } catch (error) {
    console.error("❌ Erreur connexion MongoDB:", error);
    process.exit(1);
  }
};

// Créer des utilisateurs de test
const createTestUsers = async () => {
  console.log("👥 Création des utilisateurs de test...");

  const users = [
    {
      name: "Admin Test",
      email: "admin@test.com",
      password: await bcrypt.hash("password123", 12),
      role: "admin",
      phone: "+224 622 123 456",
      address: {
        street: "Avenue de la République",
        city: "Conakry",
        region: "Conakry",
        country: "Guinée",
      },
      isActive: true,
      isVerified: true,
    },
    {
      name: "Mamadou Diallo",
      email: "mamadou@ferme.com",
      password: await bcrypt.hash("password123", 12),
      role: "producteur",
      phone: "+224 622 234 567",
      address: {
        street: "Quartier Madina",
        city: "Conakry",
        region: "Conakry",
        country: "Guinée",
      },
      isActive: true,
      isVerified: true,
    },
    {
      name: "Aissatou Bah",
      email: "aissatou@client.com",
      password: await bcrypt.hash("password123", 12),
      role: "client",
      phone: "+224 622 345 678",
      address: {
        street: "Kipé Centre",
        city: "Conakry",
        region: "Conakry",
        country: "Guinée",
      },
      isActive: true,
      isVerified: true,
    },
    {
      name: "Ibrahim Camara",
      email: "ibrahim@producteur.com",
      password: await bcrypt.hash("password123", 12),
      role: "producteur",
      phone: "+224 622 456 789",
      address: {
        street: "Coyah Centre",
        city: "Coyah",
        region: "Kindia",
        country: "Guinée",
      },
      isActive: true,
      isVerified: true,
    },
  ];

  await User.deleteMany({});
  const createdUsers = await User.insertMany(users);
  console.log(`✅ ${createdUsers.length} utilisateurs créés`);

  return createdUsers;
};

// Créer des fermes de test
const createTestFarms = async (users) => {
  console.log("🐔 Création des fermes de test...");

  const producteur1 = users.find((u) => u.email === "mamadou@ferme.com");
  const producteur2 = users.find((u) => u.email === "ibrahim@producteur.com");

  const farms = [
    {
      name: "Ferme Avicole Madina",
      description:
        "Ferme moderne spécialisée dans l'élevage de poules pondeuses avec une capacité de 2000 poules. Nous utilisons des technologies avancées pour garantir la qualité de nos œufs.",
      contactPerson: {
        fullName: "Mamadou Diallo",
        phone: "+224 622 234 567",
        email: "mamadou@ferme.com",
        role: "Propriétaire",
      },
      address: {
        street: "Quartier Madina, Route de Dubréka",
        city: "Conakry",
        region: "Conakry",
        country: "Guinée",
        coordinates: [-13.677, 9.509],
      },
      farmType: ["poules_pondeuses"],
      capacity: {
        totalBirds: 2000,
        numberOfSheds: 4,
        area: {
          value: 5000,
          unit: "m²",
        },
      },
      poultryBatches: [
        {
          batchNumber: "LOT-001-2024",
          poultryType: "poule",
          breed: "Isa Brown",
          quantity: 500,
          entryDate: new Date("2024-01-15"),
          ageInWeeks: 25,
          source: "écloserie",
          status: "en_ponte",
          notes: "Excellent taux de ponte - 85%",
        },
        {
          batchNumber: "LOT-002-2024",
          poultryType: "poule",
          breed: "Lohmann Brown",
          quantity: 750,
          entryDate: new Date("2024-02-01"),
          ageInWeeks: 22,
          source: "écloserie",
          status: "en_ponte",
          notes: "Très bonne adaptation au climat",
        },
      ],
      certifications: [
        {
          name: "Certification Bio Guinée",
          issuingAuthority: "Ministère de l'Agriculture",
          dateIssued: new Date("2023-06-15"),
          expiryDate: new Date("2025-06-15"),
          isActive: true,
        },
      ],
      images: [
        {
          url: "/uploads/farms/ferme-madina-1.jpg",
          caption: "Vue générale de la ferme",
          isPrimary: true,
        },
        {
          url: "/uploads/farms/ferme-madina-2.jpg",
          caption: "Bâtiment des poules pondeuses",
        },
      ],
      owner: producteur1._id,
      status: "actif",
      isVerified: true,
      isFeatured: true,
      createdBy: producteur1._id,
    },
    {
      name: "Élevage Coyah Premium",
      description:
        "Ferme spécialisée dans l'élevage de poulets de chair avec des méthodes d'élevage respectueuses du bien-être animal. Production de 1000 poulets par cycle.",
      contactPerson: {
        fullName: "Ibrahim Camara",
        phone: "+224 622 456 789",
        email: "ibrahim@producteur.com",
        role: "Gérant",
      },
      address: {
        street: "Route Nationale Coyah-Kindia",
        city: "Coyah",
        region: "Kindia",
        country: "Guinée",
        coordinates: [-13.385, 9.708],
      },
      farmType: ["poulet_de_chair"],
      capacity: {
        totalBirds: 1000,
        numberOfSheds: 2,
        area: {
          value: 2000,
          unit: "m²",
        },
      },
      poultryBatches: [
        {
          batchNumber: "CHAIR-001-2024",
          poultryType: "poulet",
          breed: "Cobb 500",
          quantity: 1000,
          entryDate: new Date("2024-08-01"),
          ageInWeeks: 6,
          source: "écloserie",
          status: "en_croissance",
          notes: "Croissance excellente, poids moyen 2.2kg",
        },
      ],
      certifications: [
        {
          name: "Certification Qualité Avicole",
          issuingAuthority: "Association des Aviculteurs de Guinée",
          dateIssued: new Date("2023-03-10"),
          expiryDate: new Date("2025-03-10"),
          isActive: true,
        },
      ],
      images: [
        {
          url: "/uploads/farms/ferme-coyah-1.jpg",
          caption: "Bâtiment d'élevage moderne",
          isPrimary: true,
        },
      ],
      owner: producteur2._id,
      status: "actif",
      isVerified: true,
      isFeatured: false,
      createdBy: producteur2._id,
    },
  ];

  await Farm.deleteMany({});
  const createdFarms = await Farm.insertMany(farms);
  console.log(`✅ ${createdFarms.length} fermes créées`);

  return createdFarms;
};

// Créer des projets industriels de test
const createTestIndustrialProjects = async () => {
  console.log("🏭 Création des projets industriels de test...");

  const projects = [
    {
      name: "Ferme Complète 5000 Poules Pondeuses",
      description:
        "Solution clé en main pour une ferme moderne de 5000 poules pondeuses incluant tous les équipements nécessaires : bâtiments, cages automatiques, système d'alimentation et d'abreuvement, ventilation, éclairage LED, système de collecte d'œufs automatisé.",
      category: "equipement_pondeuses",
      specifications: {
        capacity: {
          value: 5000,
          unit: "poules",
          description: "Capacité maximale de 5000 poules pondeuses",
        },
        equipment: [
          {
            name: "Cages automatiques en batterie",
            brand: "Big Dutchman",
            model: "Eurovent EU",
            quantity: 50,
            specifications: "8 étages, 100 poules par cage",
            price: 2500000,
          },
          {
            name: "Système d'alimentation automatique",
            brand: "Roxell",
            model: "Spiralflex",
            quantity: 1,
            specifications: "Distribution automatique programmable",
            price: 15000000,
          },
          {
            name: "Système d'abreuvement nipples",
            brand: "Lubing",
            model: "Winkel Nipple",
            quantity: 1,
            specifications: "Système haute pression avec régulateurs",
            price: 8000000,
          },
        ],
        infrastructure: {
          buildings: [
            {
              type: "Bâtiment principal",
              area: 1200,
              specifications: "Structure métallique, isolation thermique",
            },
            {
              type: "Local technique",
              area: 100,
              specifications: "Stockage aliments et équipements",
            },
          ],
          utilities: [
            "Électricité 380V",
            "Eau courante",
            "Évacuation eaux usées",
          ],
          specialFeatures: [
            "Ventilation automatique",
            "Éclairage LED programmable",
            "Système d'alarme",
          ],
        },
        technology: {
          automationLevel: "fully_automated",
          monitoringSystems: [
            "Capteurs température",
            "Capteurs humidité",
            "Surveillance vidéo",
          ],
          controlSystems: [
            "Automate programmable",
            "Interface tactile",
            "Application mobile",
          ],
        },
      },
      pricing: {
        basePrice: 450000000,
        currency: "GNF",
        priceBreakdown: [
          {
            category: "Équipements",
            amount: 280000000,
            percentage: 62,
            description: "Cages, alimentation, abreuvement",
          },
          {
            category: "Infrastructure",
            amount: 120000000,
            percentage: 27,
            description: "Bâtiments et aménagements",
          },
          {
            category: "Installation",
            amount: 35000000,
            percentage: 8,
            description: "Montage et mise en service",
          },
          {
            category: "Formation",
            amount: 15000000,
            percentage: 3,
            description: "Formation du personnel",
          },
        ],
        financingOptions: [
          {
            type: "Crédit bancaire",
            terms: "5 ans",
            interestRate: 12,
            description: "Financement avec nos partenaires bancaires",
          },
        ],
      },
      timeline: {
        designPhase: {
          duration: 15,
          description: "Étude et conception détaillée",
        },
        procurementPhase: {
          duration: 30,
          description: "Commande et livraison équipements",
        },
        constructionPhase: {
          duration: 45,
          description: "Construction et installation",
        },
        commissioningPhase: {
          duration: 10,
          description: "Tests et mise en service",
        },
        totalDuration: 100,
        milestones: [
          {
            name: "Validation du design",
            description: "Approbation des plans par le client",
            expectedDate: new Date("2024-10-15"),
          },
          {
            name: "Début construction",
            description: "Démarrage des travaux de construction",
            expectedDate: new Date("2024-11-15"),
          },
        ],
      },
      media: {
        images: [
          {
            url: "/uploads/projects/ferme-5000-poules-1.jpg",
            caption: "Vue d'ensemble de la ferme",
            isPrimary: true,
            category: "exterior",
          },
          {
            url: "/uploads/projects/ferme-5000-poules-2.jpg",
            caption: "Intérieur avec cages automatiques",
            isPrimary: false,
            category: "interior",
          },
        ],
        documents: [
          {
            name: "Brochure technique",
            type: "PDF",
            url: "/uploads/projects/brochure-ferme-5000.pdf",
            description: "Spécifications techniques détaillées",
            isPublic: true,
          },
        ],
      },
      caseStudies: [
        {
          clientName: "Ferme Moderne Kindia",
          location: "Kindia, Guinée",
          projectSize: "5000 poules pondeuses",
          completionDate: new Date("2023-12-01"),
          results: "Taux de ponte de 92%, ROI atteint en 18 mois",
          testimonial:
            "Excellent accompagnement et équipements de qualité. Nous recommandons vivement.",
          images: ["/uploads/projects/case-study-kindia.jpg"],
        },
      ],
      status: "available",
      availability: {
        regions: ["Conakry", "Kindia", "Boké", "Mamou"],
        leadTime: {
          min: 90,
          max: 120,
          unit: "days",
        },
      },
      featured: true,
      tags: ["poules pondeuses", "automatique", "clé en main", "moderne"],
      seoData: {
        metaTitle:
          "Ferme Complète 5000 Poules Pondeuses - Solution Clé en Main",
        metaDescription:
          "Installation complète pour ferme moderne de 5000 poules pondeuses avec équipements automatiques et accompagnement professionnel.",
        keywords: [
          "ferme poules pondeuses",
          "équipement avicole",
          "automatisation",
          "guinée",
        ],
      },
    },
    {
      name: "Couvoir Industriel 10000 Œufs",
      description:
        "Couvoir moderne avec incubateurs automatiques pour 10000 œufs, système de contrôle climatique avancé et éclosoirs de dernière génération.",
      category: "couvoir_industriel",
      specifications: {
        capacity: {
          value: 10000,
          unit: "œufs par cycle",
          description: "Capacité d'incubation de 10000 œufs",
        },
        equipment: [
          {
            name: "Incubateur automatique",
            brand: "Petersime",
            model: "BioStreamer",
            quantity: 2,
            specifications: "Contrôle automatique température et humidité",
            price: 85000000,
          },
        ],
      },
      pricing: {
        basePrice: 250000000,
        currency: "GNF",
      },
      timeline: {
        totalDuration: 60,
      },
      status: "available",
      featured: false,
      tags: ["couvoir", "incubation", "industriel"],
    },
  ];

  await IndustrialProject.deleteMany({});
  const createdProjects = await IndustrialProject.insertMany(projects);
  console.log(`✅ ${createdProjects.length} projets industriels créés`);

  return createdProjects;
};

// Créer des avis de test
const createTestReviews = async (users, farms) => {
  console.log("⭐ Création des avis de test...");

  const client = users.find((u) => u.role === "client");

  const reviews = [
    {
      target: farms[0]._id,
      targetModel: "Farm",
      author: client._id,
      rating: 5,
      title: "Excellente ferme, œufs de qualité !",
      comment:
        "J'achète régulièrement des œufs de cette ferme et je suis toujours satisfait de la qualité. Les œufs sont frais, les jaunes bien orangés et le goût est excellent. L'équipe est professionnelle et les livraisons sont ponctuelles.",
      status: "approved",
    },
    {
      target: farms[1]._id,
      targetModel: "Farm",
      author: client._id,
      rating: 4,
      title: "Bons poulets, service à améliorer",
      comment:
        "Les poulets sont de bonne qualité, bien nourris et savoureux. Cependant, les délais de livraison pourraient être améliorés. Dans l'ensemble, je recommande cette ferme.",
      status: "approved",
    },
  ];

  await Review.deleteMany({});
  const createdReviews = await Review.insertMany(reviews);
  console.log(`✅ ${createdReviews.length} avis créés`);

  return createdReviews;
};

// Créer des conversations de test
const createTestConversations = async (users) => {
  console.log("💬 Création des conversations de test...");

  const admin = users.find((u) => u.role === "admin");
  const client = users.find((u) => u.role === "client");

  const conversations = [
    {
      participants: [
        { user: admin._id, role: "admin", isActive: true },
        { user: client._id, role: "client", isActive: true },
      ],
      type: "support",
      title: "Demande d'information sur les fermes",
      status: "active",
    },
  ];

  await Conversation.deleteMany({});
  const createdConversations = await Conversation.insertMany(conversations);

  // Créer quelques messages de test
  const messages = [
    {
      conversation: createdConversations[0]._id,
      sender: client._id,
      content:
        "Bonjour, je souhaiterais avoir des informations sur vos fermes partenaires dans la région de Conakry.",
      messageType: "text",
      status: "delivered",
    },
    {
      conversation: createdConversations[0]._id,
      sender: admin._id,
      content:
        "Bonjour ! Nous avons plusieurs fermes partenaires à Conakry. Je vais vous envoyer la liste avec les détails.",
      messageType: "text",
      status: "delivered",
    },
  ];

  await Message.deleteMany({});
  await Message.insertMany(messages);

  console.log(
    `✅ ${createdConversations.length} conversations créées avec des messages`
  );

  return createdConversations;
};

// Fonction principale
const seedNewFeatures = async () => {
  console.log("🌱 Démarrage du seeding des nouvelles fonctionnalités...");
  console.log("=".repeat(60));

  try {
    await connectDB();

    const users = await createTestUsers();
    const farms = await createTestFarms(users);
    const projects = await createTestIndustrialProjects();
    const reviews = await createTestReviews(users, farms);
    const conversations = await createTestConversations(users);

    console.log("\n" + "=".repeat(60));
    console.log("✅ Seeding terminé avec succès !");
    console.log("\n📊 Résumé:");
    console.log(`   👥 Utilisateurs: ${users.length}`);
    console.log(`   🐔 Fermes: ${farms.length}`);
    console.log(`   🏭 Projets industriels: ${projects.length}`);
    console.log(`   ⭐ Avis: ${reviews.length}`);
    console.log(`   💬 Conversations: ${conversations.length}`);

    console.log("\n🔑 Comptes de test créés:");
    console.log("   Admin: admin@test.com / password123");
    console.log("   Producteur 1: mamadou@ferme.com / password123");
    console.log("   Producteur 2: ibrahim@producteur.com / password123");
    console.log("   Client: aissatou@client.com / password123");
  } catch (error) {
    console.error("❌ Erreur lors du seeding:", error);
  } finally {
    await mongoose.disconnect();
    console.log("\n🔌 Déconnexion de MongoDB");
  }
};

// Exécuter le seeding si le script est appelé directement
if (require.main === module) {
  seedNewFeatures();
}

module.exports = { seedNewFeatures };
