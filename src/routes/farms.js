/**
 * Routes des fermes
 * Gère les endpoints pour la création, lecture, mise à jour et suppression des fermes
 */

const express = require("express");
const { body } = require("express-validator");
const farmController = require("../controllers/farmController");
const { authenticate, authorize } = require("../middleware/auth");
const { handleValidationErrors } = require("../middleware/validation");

const router = express.Router();

// Validation pour la création/mise à jour de ferme
const farmValidation = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom de la ferme doit contenir entre 2 et 100 caractères"),

  body("description")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("La description ne peut pas dépasser 1000 caractères"),

  body("type")
    .isIn(["poulets", "poules", "poussins", "oeufs", "mixte"])
    .withMessage("Le type doit être poulets, poules, poussins, oeufs ou mixte"),

  body("size")
    .optional()
    .isNumeric()
    .withMessage("La taille doit être un nombre"),

  body("location.city")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("La ville doit contenir entre 2 et 100 caractères"),

  body("location.district")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Le district doit contenir entre 2 et 100 caractères"),

  body("contact.phone")
    .optional()
    .matches(/^(\+224|224)[0-9]{9}$/)
    .withMessage("Format de téléphone guinéen invalide"),

  body("contact.email")
    .optional()
    .isEmail()
    .withMessage("Format d'email invalide"),
];

// Routes publiques
router.get("/", farmController.getAllFarms);
router.get("/stats", farmController.getFarmStats);
router.get("/:id", farmController.getFarmById);

// Routes protégées
router.use(authenticate);

// Routes pour les producteurs
router.post(
  "/",
  farmValidation,
  handleValidationErrors,
  farmController.createFarm
);
router.put(
  "/:id",
  farmValidation,
  handleValidationErrors,
  farmController.updateFarm
);
router.delete("/:id", farmController.deleteFarm);
router.get("/user/:userId?", farmController.getUserFarms);

// Routes pour les admins
router.patch("/:id/verify", authorize("admin"), farmController.verifyFarm);

module.exports = router;
