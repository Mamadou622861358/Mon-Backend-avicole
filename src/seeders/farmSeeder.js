const mongoose = require("mongoose");
const Farm = require("../models/Farm");
const User = require("../models/User");
const config = require("../config");

const farmData = [
  {
    name: "Ferme Avicole Kindia",
    description:
      "Grande ferme spécialisée dans l'élevage de poulets de chair et la production d'œufs, située dans la région de Kindia. Nos installations modernes et notre équipe expérimentée garantissent une production de qualité.",
    contactPerson: {
      fullName: "Mamadou Diallo",
      phone: "+224 621 234567",
      email: "mamadou.diallo@kindiafarm.com",
      role: "Propriétaire",
    },
    address: {
      street: "Route de Conakry",
      city: "Kindia",
      region: "Kindia",
      country: "Guinée",
      coordinates: [-12.8656, 10.0569],
    },
    farmType: ["poulet_de_chair", "poules_pondeuses"],
    capacity: {
      totalBirds: 5000,
      numberOfSheds: 4,
      area: {
        value: 2,
        unit: "ha",
      },
    },
    poultryBatches: [
      {
        batchNumber: "KIN-2024-01",
        poultryType: "poulet",
        breed: "Cobb 500",
        quantity: 2500,
        entryDate: new Date("2024-01-15"),
        ageInWeeks: 4,
        source: "écloserie",
        status: "en_croissance",
        notes: "Lot en bonne santé",
      },
      {
        batchNumber: "KIN-2024-02",
        poultryType: "poule",
        breed: "Isa Brown",
        quantity: 2500,
        entryDate: new Date("2024-02-01"),
        ageInWeeks: 20,
        source: "éleveur",
        status: "en_ponte",
        notes: "Production d'œufs stable",
      },
    ],
    images: [
      {
        url: "https://images.unsplash.com/photo-1569396327972-6231a5b05ea8",
        caption: "Vue principale de la ferme",
        isPrimary: true,
      },
    ],
    status: "actif",
    isVerified: true,
    isFeatured: true,
  },
  {
    name: "Ferme Avicole Labé",
    description:
      "Ferme familiale spécialisée dans l'élevage de poules pondeuses. Production d'œufs frais et de qualité pour la région de Labé et ses environs.",
    contactPerson: {
      fullName: "Aissatou Barry",
      phone: "+224 622 345678",
      email: "aissatou.barry@labefarm.com",
      role: "Gérante",
    },
    address: {
      street: "Quartier Daka",
      city: "Labé",
      region: "Labé",
      country: "Guinée",
      coordinates: [-12.2833, 11.3167],
    },
    farmType: ["poules_pondeuses"],
    capacity: {
      totalBirds: 3000,
      numberOfSheds: 2,
      area: {
        value: 1.5,
        unit: "ha",
      },
    },
    poultryBatches: [
      {
        batchNumber: "LAB-2024-01",
        poultryType: "poule",
        breed: "Lohmann Brown",
        quantity: 1500,
        entryDate: new Date("2024-01-01"),
        ageInWeeks: 22,
        source: "éleveur",
        status: "en_ponte",
        notes: "Excellente production d'œufs",
      },
      {
        batchNumber: "LAB-2024-02",
        poultryType: "poule",
        breed: "Lohmann Brown",
        quantity: 1500,
        entryDate: new Date("2024-02-15"),
        ageInWeeks: 18,
        source: "éleveur",
        status: "en_croissance",
        notes: "Préparation à la ponte",
      },
    ],
    images: [
      {
        url: "https://images.unsplash.com/photo-1588597989061-b60ad0eefdbf",
        caption: "Nos installations",
        isPrimary: true,
      },
    ],
    status: "actif",
    isVerified: true,
    isFeatured: false,
  },
  {
    name: "Ferme Avicole Kankan",
    description:
      "Centre d'élevage moderne spécialisé dans la reproduction et l'éclosion. Fournisseur principal de poussins d'un jour pour la région de Kankan.",
    contactPerson: {
      fullName: "Sékou Condé",
      phone: "+224 623 456789",
      email: "sekou.conde@kankanfarm.com",
      role: "Directeur",
    },
    address: {
      street: "Zone Industrielle",
      city: "Kankan",
      region: "Kankan",
      country: "Guinée",
      coordinates: [-9.3067, 10.3833],
    },
    farmType: ["reproduction", "couvoir"],
    capacity: {
      totalBirds: 8000,
      numberOfSheds: 6,
      area: {
        value: 3,
        unit: "ha",
      },
    },
    poultryBatches: [
      {
        batchNumber: "KAN-2024-01",
        poultryType: "poule",
        breed: "Ross 308",
        quantity: 4000,
        entryDate: new Date("2024-01-01"),
        ageInWeeks: 30,
        source: "éleveur",
        status: "en_ponte",
        notes: "Production d'œufs à couver",
      },
      {
        batchNumber: "KAN-2024-02",
        poultryType: "coq",
        breed: "Ross 308",
        quantity: 400,
        entryDate: new Date("2024-01-01"),
        ageInWeeks: 30,
        source: "éleveur",
        status: "en_croissance",
        notes: "Reproducteurs",
      },
      {
        batchNumber: "KAN-2024-03",
        poultryType: "poussin",
        breed: "Ross 308",
        quantity: 3600,
        entryDate: new Date("2024-02-20"),
        ageInWeeks: 1,
        source: "écloserie",
        status: "en_croissance",
        notes: "Nouvelle éclosion",
      },
    ],
    images: [
      {
        url: "https://images.unsplash.com/photo-1578051696754-4652a8f67882",
        caption: "Couvoir moderne",
        isPrimary: true,
      },
    ],
    status: "actif",
    isVerified: true,
    isFeatured: true,
  },
];

async function seedFarms() {
  try {
    // Connexion à la base de données
    await mongoose.connect(
      config.mongodb.uri || "mongodb://localhost:27017/guineeavicole",
      config.mongodb.options
    );
    console.log("Connecté à la base de données");

    // Supprimer les fermes existantes
    await Farm.deleteMany({});
    console.log("Anciennes fermes supprimées");

    // Créer un utilisateur admin si nécessaire
    let admin = await User.findOne({ role: "admin" });
    if (!admin) {
      admin = await User.create({
        firstName: "Admin",
        lastName: "System",
        email: "admin@guineeavicole.com",
        password: "Admin123!",
        role: "admin",
      });
    }

    // Ajouter l'ID de l'admin à chaque ferme
    const farmsWithAdmin = farmData.map((farm) => ({
      ...farm,
      owner: admin._id,
      createdBy: admin._id,
      updatedBy: admin._id,
    }));

    // Créer les nouvelles fermes
    const createdFarms = await Farm.create(farmsWithAdmin);
    console.log(`${createdFarms.length} fermes créées avec succès`);

    // Déconnexion
    await mongoose.disconnect();
    console.log("Déconnecté de la base de données");
  } catch (error) {
    console.error("Erreur lors du seeding :", error);
    process.exit(1);
  }
}

// Exécuter le seeding
seedFarms();
