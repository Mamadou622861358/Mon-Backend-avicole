/**
 * Routes pour la gestion des produits
 */

const express = require("express");
const { body, query, param } = require("express-validator");
const productController = require("../controllers/productController");
const { authenticate, authorize } = require("../middleware/auth");
const { handleValidationErrors } = require("../middleware/validation");

const router = express.Router();

// Validation pour la création de produit
const createProductValidation = [
  body("name")
    .trim()
    .isLength({ min: 3 })
    .withMessage("Le nom doit contenir au moins 3 caractères"),
  body("description")
    .trim()
    .isLength({ min: 10 })
    .withMessage("La description doit contenir au moins 10 caractères"),
  body("category")
    .isIn(["poulets", "poussins", "oeufs", "aliments", "services"])
    .withMessage("Catégorie invalide"),
  body("price")
    .isFloat({ min: 0 })
    .withMessage("Le prix doit être un nombre positif"),
  body("unit")
    .isIn(["kg", "unité", "dozen", "sac", "service"])
    .withMessage("Unité de mesure invalide"),
  body("stock")
    .isInt({ min: 0 })
    .withMessage("Le stock doit être un entier positif"),
  body("farm").isMongoId().withMessage("ID de ferme invalide"),
];

// Validation pour la mise à jour de produit
const updateProductValidation = [
  param("id").isMongoId().withMessage("ID de produit invalide"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 3 })
    .withMessage("Le nom doit contenir au moins 3 caractères"),
  body("description")
    .optional()
    .trim()
    .isLength({ min: 10 })
    .withMessage("La description doit contenir au moins 10 caractères"),
  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Le prix doit être un nombre positif"),
  body("stock")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Le stock doit être un entier positif"),
];

// Validation pour les notes
const ratingValidation = [
  param("id").isMongoId().withMessage("ID de produit invalide"),
  body("rating")
    .isInt({ min: 1, max: 5 })
    .withMessage("La note doit être entre 1 et 5"),
  body("comment")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Le commentaire ne peut pas dépasser 500 caractères"),
];

// Validation pour les filtres de recherche
const searchValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Le numéro de page doit être un entier positif"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("La limite doit être entre 1 et 100"),
  query("category")
    .optional()
    .isIn(["poulets", "poussins", "oeufs", "aliments", "services"])
    .withMessage("Catégorie invalide"),
  query("minPrice")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Le prix minimum doit être un nombre positif"),
  query("maxPrice")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Le prix maximum doit être un nombre positif"),
  query("sortBy")
    .optional()
    .isIn(["name", "price", "createdAt", "averageRating"])
    .withMessage("Critère de tri invalide"),
  query("sortOrder")
    .optional()
    .isIn(["asc", "desc"])
    .withMessage("Ordre de tri invalide"),
];

// Routes publiques
router.get(
  "/",
  searchValidation,
  handleValidationErrors,
  productController.getAllProducts
);
router.get("/stats", productController.getProductStats);
router.get(
  "/:id",
  param("id").isMongoId().withMessage("ID invalide"),
  handleValidationErrors,
  productController.getProductById
);

// Routes protégées (authentification requise)
router.use(authenticate);

// Créer un produit (producteurs uniquement)
router.post(
  "/",
  authorize(["producteur"]),
  createProductValidation,
  handleValidationErrors,
  productController.createProduct
);

// Mettre à jour un produit (propriétaire uniquement)
router.put(
  "/:id",
  authorize(["producteur"]),
  updateProductValidation,
  handleValidationErrors,
  productController.updateProduct
);

// Supprimer un produit (propriétaire uniquement)
router.delete(
  "/:id",
  authorize(["producteur"]),
  param("id").isMongoId().withMessage("ID invalide"),
  handleValidationErrors,
  productController.deleteProduct
);

// Ajouter une note (clients et producteurs)
router.post(
  "/:id/ratings",
  authorize(["client", "producteur"]),
  ratingValidation,
  handleValidationErrors,
  productController.addRating
);

module.exports = router;
