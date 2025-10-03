const { body, param, query } = require("express-validator");

// Validation pour la récupération des fermes
exports.validateGetFarms = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("La page doit être un nombre positif"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("La limite doit être entre 1 et 100"),
  query("status")
    .optional()
    .isIn(["actif", "inactif", "en_construction", "en_pause"])
    .withMessage("Statut invalide"),
  query("farmType")
    .optional()
    .isIn([
      "poulet_de_chair",
      "poules_pondeuses",
      "reproduction",
      "couvoir",
      "autre",
    ])
    .withMessage("Type de ferme invalide"),
  query("region")
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Région invalide"),
  query("owner")
    .optional()
    .isMongoId()
    .withMessage("ID de propriétaire invalide"),
  query("search").optional().isString().trim(),
];

// Validation pour la récupération d'une ferme
exports.validateGetFarm = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
];

// Validation pour la création d'une ferme
exports.validateCreateFarm = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom doit contenir entre 2 et 100 caractères"),
  body("description")
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage("La description doit contenir entre 10 et 1000 caractères"),
  body("contactPerson.fullName")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom du contact doit contenir entre 2 et 100 caractères"),
  body("contactPerson.phone")
    .optional()
    .matches(/^(\+224|224)?[0-9]{9}$/)
    .withMessage("Format de téléphone guinéen invalide"),
  body("contactPerson.email")
    .optional()
    .isEmail()
    .withMessage("Format d'email invalide"),
  body("address.city")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("La ville doit contenir entre 2 et 100 caractères"),
  body("address.region")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("La région doit contenir entre 2 et 100 caractères"),
  body("farmType")
    .isArray()
    .withMessage("Le type de ferme doit être un tableau")
    .custom((value) => {
      const validTypes = [
        "poulet_de_chair",
        "poules_pondeuses",
        "reproduction",
        "couvoir",
        "autre",
      ];
      return value.every((type) => validTypes.includes(type));
    })
    .withMessage("Type(s) de ferme invalide(s)"),
];

// Validation pour la mise à jour d'une ferme
exports.validateUpdateFarm = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
  ...exports.validateCreateFarm,
];

// Validation pour la suppression d'une ferme
exports.validateDeleteFarm = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
];

// Validation pour la suppression définitive d'une ferme
exports.validatePermanentDeleteFarm = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
];

// Validation pour la gestion des lots de volailles
exports.validateManagePoultryBatches = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
  body("action")
    .isIn(["add", "update", "remove"])
    .withMessage("Action invalide"),
  body("batchId").optional().isMongoId().withMessage("ID de lot invalide"),
  body("batchData")
    .optional()
    .isObject()
    .withMessage("Données de lot invalides"),
  body("batchData.batchNumber")
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Numéro de lot requis"),
  body("batchData.poultryType")
    .optional()
    .isIn([
      "poulet",
      "poule",
      "poulette",
      "coq",
      "poussin",
      "canard",
      "dinde",
      "autre",
    ])
    .withMessage("Type de volaille invalide"),
  body("batchData.quantity")
    .optional()
    .isInt({ min: 1 })
    .withMessage("La quantité doit être un nombre positif"),
  body("batchData.status")
    .optional()
    .isIn(["en_croissance", "en_ponte", "réforme", "abattu", "décédé"])
    .withMessage("Statut invalide"),
];

// Validation pour les statistiques d'une ferme
exports.validateGetFarmStats = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
];

// Validation pour le contact d'une ferme
exports.validateContactFarm = [
  param("id").isMongoId().withMessage("ID de ferme invalide"),
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom doit contenir entre 2 et 100 caractères"),
  body("email").trim().isEmail().withMessage("Format d'email invalide"),
  body("message")
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage("Le message doit contenir entre 10 et 1000 caractères"),
];
