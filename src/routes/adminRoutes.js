const express = require("express");
const adminController = require("../controllers/adminController");
const adminFarmController = require("../controllers/adminFarmController");
const adminServicesController = require("../controllers/adminServicesController");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Ensure uploads directory exists
const servicesDir = path.join(__dirname, "../uploads/services");
try { fs.mkdirSync(servicesDir, { recursive: true }); } catch {}

// Multer storage for admin services images
const servicesStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, servicesDir);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `service-${unique}${ext}`);
  },
});
const uploadServiceImage = multer({ storage: servicesStorage });
const authController = require("../controllers/authController");
// const adminValidation = require('../validations/adminValidation');

const router = express.Router();

// Middleware pour protéger toutes les routes admin
router.use(authController.protect);
router.use(authController.restrictTo("admin"));

/**
 * DASHBOARD & STATISTIQUES
 */
router.get("/dashboard/stats", adminController.getDashboardStats);
router.get("/reports/sales", adminController.getSalesReport);
router.get("/reports/users", adminController.getUsersReport);
router.get("/reports/products", adminController.getProductsReport);
router.get("/reports/farms", adminController.getFarmsReport);

// Contacts fermes (compatibilité Dashboard)
router.get("/farm-contacts", adminController.getFarmContacts);
router.patch(
  "/farm-contacts/:ticketId/status",
  adminController.updateFarmContactStatus
);
router.get("/farm-contacts/export", adminController.exportFarmContactsCsv);
router.get("/integrity/summary", adminController.getIntegritySummary);

/**
 * GESTION DES UTILISATEURS
 */
router
  .route("/users")
  .get(adminController.getAllUsers)
  .post(adminController.createUser);

router
  .route("/users/:id")
  .get(adminController.getUser)
  .patch(adminController.updateUser)
  .delete(adminController.deleteUser);

router.patch("/users/:id/toggle-status", adminController.toggleUserStatus);

/**
 * GESTION DES PRODUITS
 */
router
  .route("/products")
  .get(adminController.getAllProducts)
  .post(adminController.createProduct);

router
  .route("/products/:id")
  .get((req, res, next) =>
    typeof adminController.getProduct === "function"
      ? adminController.getProduct(req, res, next)
      : res
          .status(501)
          .json({ status: "error", message: "getProduct non implémenté" })
  )
  .put(adminController.updateProduct)
  .patch(adminController.updateProduct)
  .delete(adminController.deleteProduct);

router.patch("/products/:id/moderate", adminController.moderateProduct);

// Catégories produits (admin)
router
  .route("/categories")
  .get(adminController.getAllCategories)
  .post(adminController.createCategory);

router
  .route("/categories/:id")
  .get(adminController.getCategory)
  .put(adminController.updateCategory)
  .delete(adminController.deleteCategory);

/**
 * GESTION DES COMMANDES
 */
router
  .route("/orders")
  .get(adminController.getAllOrders)
  .post(adminController.createOrder);

router
  .route("/orders/:id")
  .get(adminController.getOrder)
  .put(adminController.updateOrder)
  .delete(adminController.deleteOrder);
router.patch("/orders/:id/status", adminController.updateOrderStatus);
router.patch("/orders/:id/cancel", adminController.cancelOrder);

/**
 * GESTION DES FERMES
 */
router
  .route("/farms")
  .get(adminFarmController.getAllFarms)
  .post(adminFarmController.createFarm);

router
  .route("/farms/:id")
  .put(adminFarmController.updateFarm)
  .delete(adminFarmController.deleteFarm);

router.patch("/farms/:id/moderate", adminFarmController.moderateFarm);

/**
 * GESTION DES SERVICES (in-memory pour développement)
 */
router
  .route("/services")
  .get(adminServicesController.getAllServices)
  .post(uploadServiceImage.single('image'), adminServicesController.createService);

router
  .route("/services/:id")
  .put(uploadServiceImage.single('image'), adminServicesController.updateService)
  .delete(adminServicesController.deleteService);

router.patch(
  "/services/:id/status",
  adminServicesController.updateServiceStatus
);

/**
 * GESTION DES LIVRAISONS (stubs)
 */
router
  .route("/deliveries")
  .get(adminController.getAllDeliveries)
  .post(adminController.createDelivery);

router
  .route("/deliveries/:id")
  .put(adminController.updateDelivery)
  .delete(adminController.deleteDelivery);

router.patch("/deliveries/:id/status", adminController.updateDeliveryStatus);

/**
 * GESTION DES ANIMAUX (stubs)
 */
router
  .route("/animals")
  .get(adminController.getAllAnimals)
  .post(adminController.createAnimal);

router
  .route("/animals/:id")
  .put(adminController.updateAnimal)
  .delete(adminController.deleteAnimal);

/**
 * FORUMS (catégories & sujets) (stubs)
 */
router
  .route("/forums/categories")
  .get(adminController.getAllForumCategories)
  .post(adminController.createForumCategory);

router.delete("/forums/categories/:id", adminController.deleteForumCategory);

router
  .route("/forums/topics")
  .get(adminController.getAllForumTopics)
  .post(adminController.createForumTopic);

router
  .route("/forums/topics/:id")
  .put(adminController.updateForumTopic)
  .delete(adminController.deleteForumTopic);

router.patch(
  "/forums/topics/:id/status",
  adminController.updateForumTopicStatus
);

/**
 * GESTION DES AVIS
 */
router
  .route("/reviews")
  .get(adminController.getAllReviews)
  .post(adminController.createReview);
router
  .route("/reviews/:id")
  .put(adminController.updateReview)
  .delete(adminController.deleteReview);
router.patch("/reviews/:id/moderate", adminController.moderateReview);

/**
 * GESTION DES CONVERSATIONS
 */
router.get("/conversations", adminController.getAllConversations);
router.patch("/conversations/:id/close", adminController.closeConversation);

/**
 * GESTION DES DEVIS
 */
router.get("/quotes", adminController.getAllQuotes);
router.get("/quotes/export", adminController.exportQuotesCsv);
router.patch("/quotes/:id/assign", adminController.assignQuote);
router.patch("/quotes/:id/status", adminController.updateQuoteStatus);
router.post("/quotes/:id/notes", adminController.addQuoteNote);

/**
 * DOCUMENTATION (fichiers)
 */
router.get("/docs", adminController.getAllDocs);
router.get("/docs/file/:id", adminController.getDocFile);
router.post("/docs", adminController.createDoc);
router.delete("/docs/:id", adminController.deleteDoc);

/**
 * NOTIFICATIONS SYSTÈME
 */
router
  .route("/notifications")
  .get(adminController.getAllNotifications)
  .post(adminController.createNotification);
router
  .route("/notifications/:id")
  .put(adminController.updateNotification)
  .delete(adminController.deleteNotification);
router.patch(
  "/notifications/:id/status",
  adminController.updateNotificationStatus
);
router.post(
  "/notifications/broadcast",
  adminController.sendBroadcastNotification
);

/**
 * CONFIGURATION SYSTÈME
 */
router
  .route("/config")
  .get(adminController.getSystemConfig)
  .patch(adminController.updateSystemConfig);

// Export rapports CSV
router.get("/reports/export", adminController.exportReportsCsv);

module.exports = router;
