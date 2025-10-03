const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const { checkUserRole } = require('../middleware/permissions');

// Rôles autorisés
const adminRole = ['admin'];
const allRoles = ['admin', 'farmer', 'buyer'];

// Routes protégées par authentification
router.use(auth.authenticate);

// Route pour obtenir le profil de l'utilisateur connecté
router.get('/me', userController.getProfile);

// Mise à jour du profil utilisateur
router.patch(
  '/me',
  [
    check('name', 'Le nom est requis').optional().not().isEmpty(),
    check('email', 'Veuillez inclure un email valide').optional().isEmail(),
    check('phone', 'Numéro de téléphone invalide').optional().isMobilePhone(),
  ],
  userController.updateProfile
);

// Upload et gestion de la photo de profil
router.post('/me/photo', userController.uploadProfilePhoto, userController.updateProfilePhoto);
router.delete('/me/photo', userController.deleteProfilePhoto);

// Mise à jour du mot de passe
router.patch(
  '/update-password',
  [
    check('currentPassword', 'Le mot de passe actuel est requis').exists(),
    check('newPassword', 'Veuillez fournir un nouveau mot de passe avec 6 caractères ou plus').isLength({ min: 6 }),
  ],
  userController.updatePassword
);

// Routes réservées aux administrateurs
router.use(checkUserRole(adminRole));

// Obtenir tous les utilisateurs
router.get('/', userController.getAllUsers);

// Créer un nouvel utilisateur (admin uniquement)
router.post(
  '/',
  [
    check('name', 'Le nom est requis').not().isEmpty(),
    check('email', 'Veuillez inclure un email valide').isEmail(),
    check('password', 'Veuillez entrer un mot de passe avec 6 caractères ou plus').isLength({ min: 6 }),
    check('role', 'Rôle invalide').isIn(['admin', 'farmer', 'buyer']),
  ],
  userController.createUser
);

// Gestion d'un utilisateur spécifique par ID
router
  .route('/:id')
  .get(userController.getUserById)
  .patch(
    [
      check('name', 'Le nom est requis').optional().not().isEmpty(),
      check('email', 'Veuillez inclure un email valide').optional().isEmail(),
      check('role', 'Rôle invalide').optional().isIn(['admin', 'farmer', 'buyer']),
    ],
    userController.updateUser
  )
  .delete(userController.deleteUser);

module.exports = router;
