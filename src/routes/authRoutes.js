const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');

// Configuration de Multer pour l'upload des photos
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, 'uploads/profiles/');
  },
  filename: function(req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png' || file.mimetype === 'image/jpg') {
    cb(null, true);
  } else {
    cb(new Error('Format de fichier non supporté. Utilisez JPG, JPEG ou PNG.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // Limite de 5MB
  },
  fileFilter: fileFilter
});

// Routes d'authentification
router.post('/register', upload.single('photo'), authController.register);
router.post('/login', authController.login);
router.put('/profile', auth, upload.single('photo'), authController.updateProfile);

module.exports = router;