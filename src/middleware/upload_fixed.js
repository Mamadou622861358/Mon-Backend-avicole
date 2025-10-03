const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Configuration du stockage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "./uploads";

    // Créer les dossiers s'ils n'existent pas
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    if (!fs.existsSync(`${uploadDir}/profiles`)) {
      fs.mkdirSync(`${uploadDir}/profiles`, { recursive: true });
    }
    if (!fs.existsSync(`${uploadDir}/farms`)) {
      fs.mkdirSync(`${uploadDir}/farms`, { recursive: true });
    }
    if (!fs.existsSync(`${uploadDir}/documents`)) {
      fs.mkdirSync(`${uploadDir}/documents`, { recursive: true });
    }

    // Déterminer le dossier selon le type de fichier
    let folder = "profiles";
    if (file.fieldname === "farmPhotos") {
      folder = "farms";
    } else if (file.fieldname === "verificationDocuments") {
      folder = "documents";
    }

    cb(null, `${uploadDir}/${folder}`);
  },
  filename: (req, file, cb) => {
    // Générer un nom unique pour le fichier
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext);
  },
});

// Configuration de multer pour les photos de profil
const uploadPhoto = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Seuls les fichiers image (JPEG, JPG, PNG, GIF) sont autorisés'));
    }
  }
});

// Middleware pour gérer les erreurs d'upload
const handleUpload = (req, res, next) => {
  uploadPhoto.any()(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ 
          success: false, 
          message: 'La taille du fichier dépasse la limite autorisée (5MB)' 
        });
      }
      return res.status(400).json({ 
        success: false, 
        message: 'Erreur lors du téléchargement du fichier',
        error: err.message 
      });
    }
    next();
  });
};

// Exporter les middlewares
module.exports = {
  uploadPhoto,
  handleUpload,
  single: (fieldName) => uploadPhoto.single(fieldName),
  array: (fieldName, maxCount) => uploadPhoto.array(fieldName, maxCount),
  fields: (fields) => uploadPhoto.fields(fields)
};
