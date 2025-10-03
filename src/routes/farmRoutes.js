const express = require("express");
const router = express.Router();
const farmController = require("../controllers/farmController");
const auth = require("../middleware/auth");
const { upload } = require("../middleware/upload");
const {
  validateCreateFarm,
  validateUpdateFarm,
  validateManagePoultryBatches,
  validateGetFarmStats,
  validateDeleteFarm,
  validatePermanentDeleteFarm,
  validateGetFarm,
  validateGetFarms,
  validateContactFarm,
} = require("../validations/farmValidation");
const { validate } = require("../middleware/validation");

// Configuration de multer pour le téléchargement d'images
const uploadFarmPhotos = upload.fields([
  { name: "images", maxCount: 10 },
  { name: "documents", maxCount: 5 },
]);

// Route publique pour récupérer les fermes
router.get("/public", validateGetFarms, validate, farmController.getFarms);

// 🔐 Protéger toutes les autres routes
router.use(auth.authenticate);

/**
 * @swagger
 * tags:
 *   name: Fermes
 *   description: Gestion des fermes avicoles
 */

/**
 * @swagger
 * /api/farms:
 *   get:
 *     summary: Récupère la liste des fermes avec pagination et filtres
 *     tags: [Fermes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Numéro de la page
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Nombre d'éléments par page (max 100)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [actif, inactif, en_construction, en_pause]
 *         description: Filtrer par statut
 *       - in: query
 *         name: farmType
 *         schema:
 *           type: string
 *           enum: [poulet_de_chair, poules_pondeuses, reproduction, couvoir, autre]
 *         description: Filtrer par type de ferme
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *         description: Filtrer par région
 *       - in: query
 *         name: owner
 *         schema:
 *           type: string
 *         description: Filtrer par ID du propriétaire
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Recherche textuelle (nom, description, région, etc.)
 *     responses:
 *       200:
 *         description: Liste des fermes récupérée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Farm'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                       example: 1
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 10
 *                     totalPages:
 *                       type: integer
 *                       example: 1
 *                     hasNextPage:
 *                       type: boolean
 *                       example: false
 *                     hasPrevPage:
 *                       type: boolean
 *                       example: false
 *       500:
 *         description: Erreur serveur
 */
router
  .route("/")
  .get(validateGetFarms, validate, farmController.getFarms)

  /**
   * @swagger
   * /api/farms:
   *   post:
   *     summary: Crée une nouvelle ferme
   *     tags: [Fermes]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required:
   *               - name
   *               - description
   *               - owner
   *             properties:
   *               name:
   *                 type: string
   *                 description: Nom de la ferme
   *               description:
   *                 type: string
   *                 description: Description de la ferme
   *               owner:
   *                 type: string
   *                 description: ID du propriétaire de la ferme
   *               'contactPerson.fullName':
   *                 type: string
   *                 description: Nom complet du contact
   *               'contactPerson.phone':
   *                 type: string
   *                 description: Téléphone du contact
   *               'contactPerson.email':
   *                 type: string
   *                 format: email
   *                 description: Email du contact
   *               'contactPerson.role':
   *                 type: string
   *                 description: Rôle du contact
   *               'address.street':
   *                 type: string
   *                 description: Rue de l'adresse
   *               'address.city':
   *                 type: string
   *                 description: Ville de l'adresse
   *               'address.region':
   *                 type: string
   *                 description: Région de l'adresse
   *               'address.country':
   *                 type: string
   *                 description: Pays de l'adresse (par défaut "Guinée")
   *               'address.postalCode':
   *                 type: string
   *                 description: Code postal
   *               'address.coordinates':
   *                 type: array
   *                 items:
   *                   type: number
   *                 description: Coordonnées [longitude, latitude]
   *               farmType:
   *                 type: array
   *                 items:
   *                   type: string
   *                   enum: [poulet_de_chair, poules_pondeuses, reproduction, couvoir, autre]
   *                 description: Types de ferme
   *               'capacity.totalBirds':
   *                 type: integer
   *                 description: Capacité totale d'oiseaux
   *               'capacity.numberOfSheds':
   *                 type: integer
   *                 description: Nombre de bâtiments
   *               'capacity.area.value':
   *                 type: number
   *                 description: Superficie de la ferme
   *               'capacity.area.unit':
   *                 type: string
   *                 enum: [m², ha]
   *                 description: Unité de superficie (m² ou ha)
   *               images:
   *                 type: array
   *                 items:
   *                   type: string
   *                   format: binary
   *                 description: Images de la ferme (max 10)
   *     responses:
   *       201:
   *         description: Ferme créée avec succès
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/Farm'
   *       400:
   *         description: Données invalides
   *       401:
   *         description: Non autorisé
   *       500:
   *         description: Erreur serveur
   */
  .post(
    auth.authorize("admin", "farmer"),
    uploadFarmPhotos,
    validateCreateFarm,
    validate,
    farmController.createFarm
  );

/**
 * @swagger
 * /api/farms/{id}:
 *   get:
 *     summary: Récupère une ferme par son ID
 *     tags: [Fermes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID de la ferme
 *     responses:
 *       200:
 *         description: Ferme récupérée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Farm'
 *       404:
 *         description: Ferme non trouvée
 *       500:
 *         description: Erreur serveur
 */
router
  .route("/:id")
  .get(validateGetFarm, validate, farmController.getFarm)

  /**
   * @swagger
   * /api/farms/{id}:
   *   put:
   *     summary: Met à jour une ferme existante
   *     tags: [Fermes]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: ID de la ferme à mettre à jour
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             properties:
   *               name:
   *                 type: string
   *                 description: Nom de la ferme
   *               description:
   *                 type: string
   *                 description: Description de la ferme
   *               'contactPerson.fullName':
   *                 type: string
   *                 description: Nom complet du contact
   *               'contactPerson.phone':
   *                 type: string
   *                 description: Téléphone du contact
   *               'contactPerson.email':
   *                 type: string
   *                 format: email
   *                 description: Email du contact
   *               'contactPerson.role':
   *                 type: string
   *                 description: Rôle du contact
   *               'address.street':
   *                 type: string
   *                 description: Rue de l'adresse
   *               'address.city':
   *                 type: string
   *                 description: Ville de l'adresse
   *               'address.region':
   *                 type: string
   *                 description: Région de l'adresse
   *               'address.country':
   *                 type: string
   *                 description: Pays de l'adresse
   *               'address.postalCode':
   *                 type: string
   *                 description: Code postal
   *               'address.coordinates':
   *                 type: array
   *                 items:
   *                   type: number
   *                 description: Coordonnées [longitude, latitude]
   *               status:
   *                 type: string
   *                 enum: [actif, inactif, en_construction, en_pause]
   *                 description: Statut de la ferme
   *               isFeatured:
   *                 type: boolean
   *                 description: Mettre en avant la ferme
   *               images:
   *                 type: array
   *                 items:
   *                   type: string
   *                   format: binary
   *                 description: Nouvelles images à ajouter à la ferme
   *     responses:
   *       200:
   *         description: Ferme mise à jour avec succès
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/Farm'
   *                 message:
   *                   type: string
   *                   example: Ferme mise à jour avec succès
   *       400:
   *         description: Données invalides
   *       401:
   *         description: Non autorisé
   *       403:
   *         description: Action non autorisée
   *       404:
   *         description: Ferme non trouvée
   *       500:
   *         description: Erreur serveur
   */
  .put(
    auth.authorize("admin", "farmer"),
    uploadFarmPhotos,
    validateUpdateFarm,
    validate,
    farmController.updateFarm
  )

  /**
   * @swagger
   * /api/farms/{id}:
   *   delete:
   *     summary: Désactive une ferme (soft delete)
   *     tags: [Fermes]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: ID de la ferme à désactiver
   *     responses:
   *       200:
   *         description: Ferme désactivée avec succès
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: Ferme désactivée avec succès
   *       401:
   *         description: Non autorisé
   *       403:
   *         description: Action non autorisée
   *       404:
   *         description: Ferme non trouvée
   *       500:
   *         description: Erreur serveur
   */
  .delete(
    auth.authorize("admin", "farmer"),
    validateDeleteFarm,
    validate,
    farmController.deleteFarm
  );

/**
 * @swagger
 * /api/farms/{id}/permanent:
 *   delete:
 *     summary: Supprime définitivement une ferme (admin uniquement)
 *     tags: [Fermes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID de la ferme à supprimer définitivement
 *     responses:
 *       200:
 *         description: Ferme supprimée définitivement avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Ferme supprimée définitivement avec succès
 *       401:
 *         description: Non autorisé
 *       403:
 *         description: Action réservée aux administrateurs
 *       404:
 *         description: Ferme non trouvée
 *       500:
 *         description: Erreur serveur
 */
router.delete(
  "/:id/permanent",
  auth.authorize("admin"),
  validatePermanentDeleteFarm,
  validate,
  farmController.permanentDeleteFarm
);

/**
 * @swagger
 * /api/farms/{id}/batches:
 *   post:
 *     summary: Gère les lots de volailles d'une ferme (ajout, mise à jour, suppression)
 *     tags: [Fermes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID de la ferme
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - action
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [add, update, remove]
 *                 description: Action à effectuer (ajouter, mettre à jour ou supprimer un lot)
 *               batchId:
 *                 type: string
 *                 description: ID du lot (requis pour update et remove)
 *               batchData:
 *                 type: object
 *                 description: Données du lot (requis pour add et update)
 *                 properties:
 *                   batchNumber:
 *                     type: string
 *                     description: Numéro de lot (unique par ferme)
 *                   poultryType:
 *                     type: string
 *                     enum: [poulet, poule, poulette, coq, poussin, canard, dinde, autre]
 *                     description: Type de volaille
 *                   breed:
 *                     type: string
 *                     description: Race de la volaille
 *                   quantity:
 *                     type: integer
 *                     minimum: 1
 *                     description: Nombre d'oiseaux dans le lot
 *                   entryDate:
 *                     type: string
 *                     format: date
 *                     description: Date d'entrée du lot (format AAAA-MM-JJ)
 *                   ageInWeeks:
 *                     type: integer
 *                     minimum: 0
 *                     description: Âge des oiseaux en semaines
 *                   source:
 *                     type: string
 *                     enum: [écloserie, éleveur, autre ferme, autre]
 *                     description: Source du lot
 *                   status:
 *                     type: string
 *                     enum: [en_croissance, en_ponte, réforme, abattu, décédé]
 *                     description: Statut du lot
 *                   notes:
 *                     type: string
 *                     maxLength: 1000
 *                     description: Notes supplémentaires
 *     responses:
 *       200:
 *         description: Opération sur le lot effectuée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Farm'
 *                 message:
 *                   type: string
 *                   example: Lot ajouté avec succès
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non autorisé
 *       403:
 *         description: Action non autorisée
 *       404:
 *         description: Ferme ou lot non trouvé
 *       500:
 *         description: Erreur serveur
 */
router.post(
  "/:id/batches",
  auth.authorize("admin", "farmer", "manager"),
  validateManagePoultryBatches,
  validate,
  farmController.managePoultryBatches
);

/**
 * @swagger
 * /api/farms/{id}/stats:
 *   get:
 *     summary: Récupère les statistiques d'une ferme
 *     tags: [Fermes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID de la ferme
 *     responses:
 *       200:
 *         description: Statistiques récupérées avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalBatches:
 *                       type: integer
 *                       description: Nombre total de lots
 *                     activeBatches:
 *                       type: integer
 *                       description: Nombre de lots actifs
 *                     totalBirds:
 *                       type: integer
 *                       description: Nombre total d'oiseaux
 *                     averageMortalityRate:
 *                       type: number
 *                       format: float
 *                       description: Taux de mortalité moyen en pourcentage
 *                     batchesByStatus:
 *                       type: object
 *                       properties:
 *                         en_croissance:
 *                           type: integer
 *                         en_ponte:
 *                           type: integer
 *                         réforme:
 *                           type: integer
 *                         abattu:
 *                           type: integer
 *                         décédé:
 *                           type: integer
 *                     monthlyProduction:
 *                       type: object
 *                       properties:
 *                         eggs:
 *                           type: integer
 *                           description: Nombre d'œufs produits ce mois-ci
 *                         meat:
 *                           type: number
 *                           format: float
 *                           description: Quantité de viande produite ce mois-ci (en kg)
 *                         date:
 *                           type: string
 *                           format: date
 *                           description: Mois de référence des statistiques
 *       401:
 *         description: Non autorisé
 *       403:
 *         description: Action non autorisée
 *       404:
 *         description: Ferme non trouvée
 *       500:
 *         description: Erreur serveur
 */
router.get(
  "/:id/stats",
  auth.authorize("admin", "farmer", "manager"),
  validateGetFarmStats,
  validate,
  farmController.getFarmStats
);

/**
 * @swagger
 * /api/farms/{id}/contact:
 *   post:
 *     summary: Envoie un message de contact à une ferme
 *     tags: [Fermes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID de la ferme à contacter
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - message
 *             properties:
 *               name:
 *                 type: string
 *                 description: Nom de l'expéditeur
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email de l'expéditeur
 *               message:
 *                 type: string
 *                 description: Message à envoyer
 *     responses:
 *       201:
 *         description: Message envoyé avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       example: Message envoyé avec succès
 *       400:
 *         description: Données invalides
 *       404:
 *         description: Ferme non trouvée
 *       500:
 *         description: Erreur serveur
 */
router.post(
  "/:id/contact",
  validateContactFarm,
  validate,
  farmController.contactFarm
);

// Schémas Swagger
/**
 * @swagger
 * components:
 *   schemas:
 *     Farm:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: ID unique de la ferme
 *         name:
 *           type: string
 *           description: Nom de la ferme
 *         description:
 *           type: string
 *           description: Description de la ferme
 *         contactPerson:
 *           type: object
 *           properties:
 *             fullName:
 *               type: string
 *             phone:
 *               type: string
 *             email:
 *               type: string
 *               format: email
 *             role:
 *               type: string
 *         address:
 *           type: object
 *           properties:
 *             street:
 *               type: string
 *             city:
 *               type: string
 *             region:
 *               type: string
 *             country:
 *               type: string
 *             postalCode:
 *               type: string
 *             coordinates:
 *               type: array
 *               items:
 *                 type: number
 *               description: [longitude, latitude]
 *         farmType:
 *           type: array
 *           items:
 *             type: string
 *             enum: [poulet_de_chair, poules_pondeuses, reproduction, couvoir, autre]
 *         capacity:
 *           type: object
 *           properties:
 *             totalBirds:
 *               type: integer
 *             numberOfSheds:
 *               type: integer
 *             area:
 *               type: object
 *               properties:
 *                 value:
 *                   type: number
 *                 unit:
 *                   type: string
 *                   enum: [m², ha]
 *         poultryBatches:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/PoultryBatch'
 *         images:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Image'
 *         status:
 *           type: string
 *           enum: [actif, inactif, en_construction, en_pause]
 *         isVerified:
 *           type: boolean
 *         isFeatured:
 *           type: boolean
 *         owner:
 *           $ref: '#/components/schemas/UserRef'
 *         managers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Manager'
 *         certifications:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Certification'
 *         stats:
 *           $ref: '#/components/schemas/FarmStats'
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *         createdBy:
 *           $ref: '#/components/schemas/UserRef'
 *         updatedBy:
 *           $ref: '#/components/schemas/UserRef'
 *     PoultryBatch:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         batchNumber:
 *           type: string
 *         poultryType:
 *           type: string
 *           enum: [poulet, poule, poulette, coq, poussin, canard, dinde, autre]
 *         breed:
 *           type: string
 *         quantity:
 *           type: integer
 *         entryDate:
 *           type: string
 *           format: date
 *         ageInWeeks:
 *           type: integer
 *         source:
 *           type: string
 *           enum: [écloserie, éleveur, autre ferme, autre]
 *         status:
 *           type: string
 *           enum: [en_croissance, en_ponte, réforme, abattu, décédé]
 *         notes:
 *           type: string
 *         isActive:
 *           type: boolean
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     Image:
 *       type: object
 *       properties:
 *         url:
 *           type: string
 *         caption:
 *           type: string
 *         isPrimary:
 *           type: boolean
 *         uploadedAt:
 *           type: string
 *           format: date-time
 *     UserRef:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         email:
 *           type: string
 *           format: email
 *     Manager:
 *       type: object
 *       properties:
 *         user:
 *           $ref: '#/components/schemas/UserRef'
 *         role:
 *           type: string
 *           enum: [gestionnaire, vétérinaire, responsable_élevage, autre]
 *         permissions:
 *           type: array
 *           items:
 *             type: string
 *         addedAt:
 *           type: string
 *           format: date-time
 *         addedBy:
 *           $ref: '#/components/schemas/UserRef'
 *     Certification:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *         issuingAuthority:
 *           type: string
 *         dateIssued:
 *           type: string
 *           format: date
 *         expiryDate:
 *           type: string
 *           format: date
 *         isActive:
 *           type: boolean
 *     FarmStats:
 *       type: object
 *       properties:
 *         totalBirds:
 *           type: integer
 *         activeBatches:
 *           type: integer
 *         monthlyProduction:
 *           type: object
 *           properties:
 *             eggs:
 *               type: integer
 *             meat:
 *               type: number
 *             date:
 *               type: string
 *               format: date
 *         averageMortalityRate:
 *           type: number
 *           format: float
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 */

module.exports = router;
