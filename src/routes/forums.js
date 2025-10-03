/**
 * Routes des forums
 * Gère les endpoints pour la création, lecture, mise à jour et suppression des forums
 */

const express = require("express");
const { body } = require("express-validator");
const forumController = require("../controllers/forumController");
const { authenticate, authorize } = require("../middleware/auth");
const { handleValidationErrors } = require("../middleware/validation");

const router = express.Router();

// Validation pour la création/mise à jour de forum
const forumValidation = [
  body("title")
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage("Le titre doit contenir entre 5 et 200 caractères"),

  body("content")
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage("Le contenu doit contenir entre 10 et 5000 caractères"),

  body("category")
    .isIn([
      "general",
      "technique",
      "sante",
      "alimentation",
      "equipement",
      "vente",
      "achat",
      "conseils",
    ])
    .withMessage("Catégorie invalide"),

  body("tags")
    .optional()
    .isArray({ max: 10 })
    .withMessage("Maximum 10 tags autorisés"),
];

// Validation pour les réponses
const replyValidation = [
  body("content")
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage("La réponse doit contenir entre 5 et 2000 caractères"),
];

// Routes publiques
router.get("/", forumController.getAllForums);
router.get("/category/:category", forumController.getForumsByCategory);
router.get("/search", forumController.searchForums);
router.get("/:id", forumController.getForumById);

// Routes protégées
router.use(authenticate);

// Routes pour tous les utilisateurs connectés
router.post(
  "/",
  forumValidation,
  handleValidationErrors,
  forumController.createForum
);
router.post(
  "/:id/replies",
  replyValidation,
  handleValidationErrors,
  forumController.addReply
);
router.post("/:id/like", forumController.toggleLike);

// Routes pour les auteurs et admins
router.put(
  "/:id",
  forumValidation,
  handleValidationErrors,
  forumController.updateForum
);
router.delete("/:id", forumController.deleteForum);

module.exports = router;
