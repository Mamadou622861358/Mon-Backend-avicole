// Export des modèles
const mongoose = require("mongoose");

// Exporter les modèles individuels
const Category = require("./Category");
const Farm = require("./Farm");
const Food = require("./Food");
const Forum = require("./Forum");
const Notification = require("./Notification");
const Order = require("./Order");
const PoultryBatch = require("./PoultryBatch");
const Product = require("./Product");
const Review = require("./Review");
const User = require("./User");

// Nouveaux modèles
const { Conversation, Message } = require("./Chat");
const { Quote, IndustrialProject } = require("./Service");

// Exporter mongoose pour une utilisation dans d'autres fichiers si nécessaire
module.exports = {
  mongoose,
  Category,
  Farm,
  Food,
  Forum,
  Notification,
  Order,
  PoultryBatch,
  Product,
  Review,
  User,
  Conversation,
  Message,
  Quote,
  IndustrialProject,
};
