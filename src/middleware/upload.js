const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require('uuid');
const { createWorker } = require('tesseract.js');
const sharp = require('sharp');

// Configuration des dossiers de destination
const UPLOAD_DIR = "./uploads";
const UPLOAD_PATHS = {
  PROFILES: 'profiles',
  FARMS: 'farms',
  PRODUCTS: 'products',
  DOCUMENTS: 'documents',
  TEMP: 'temp'
};

// Créer les dossiers nécessaires
const createUploadDirs = () => {
  // Créer le dossier principal s'il n'existe pas
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  // Créer les sous-dossiers
  Object.values(UPLOAD_PATHS).forEach(dir => {
    const dirPath = path.join(UPLOAD_DIR, dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  });
};

// Appeler la création des dossiers au chargement du module
createUploadDirs();

// Configuration du stockage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let folder = UPLOAD_PATHS.TEMP;
    
    // Déterminer le dossier selon le type de fichier
    if (file.fieldname === 'profileImage') {
      folder = UPLOAD_PATHS.PROFILES;
    } else if (file.fieldname === 'farmImages' || file.fieldname === 'farmDocuments') {
      folder = file.fieldname === 'farmImages' ? UPLOAD_PATHS.FARMS : UPLOAD_PATHS.DOCUMENTS;
    } else if (file.fieldname === 'productImages') {
      folder = UPLOAD_PATHS.PRODUCTS;
    }
    
    const uploadPath = path.join(UPLOAD_DIR, folder);
    
    // S'assurer que le dossier de destination existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Générer un nom de fichier unique avec UUID
    const uniqueId = uuidv4();
    const ext = path.extname(file.originalname).toLowerCase();
    const fileName = `${uniqueId}${ext}`;
    
    // Ajouter des métadonnées au fichier
    file.originalName = file.originalname;
    file.uniqueName = fileName;
    file.uploadDate = new Date();
    
    cb(null, fileName);
  },
});

// Fonction pour valider les types de fichiers
const fileFilter = (allowedMimeTypes) => (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeType = file.mimetype;
  
  if (allowedMimeTypes.includes(mimeType) || 
      (allowedMimeTypes.includes('image/*') && mimeType.startsWith('image/'))) {
    return cb(null, true);
  }
  
  const error = new Error(`Type de fichier non autorisé. Types acceptés: ${allowedMimeTypes.join(', ')}`);
  error.code = 'LIMIT_FILE_TYPE';
  return cb(error, false);
};

// Configuration des options de base
const baseOptions = {
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB par défaut
  },
};

// Configuration pour les images de profil
const uploadProfileImage = multer({
  ...baseOptions,
  fileFilter: fileFilter(['image/jpeg', 'image/png', 'image/gif']),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB pour les photos de profil
  },
}).single('profileImage');

// Configuration pour les images de ferme
const uploadFarmImages = multer({
  ...baseOptions,
  fileFilter: fileFilter(['image/jpeg', 'image/png', 'image/gif']),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB par image
    files: 10, // Maximum 10 images
  },
}).array('farmImages', 10);

// Configuration pour les documents de ferme
const uploadFarmDocuments = multer({
  ...baseOptions,
  fileFilter: fileFilter([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
  ]),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB par document
  },
}).array('farmDocuments', 5);

// Configuration pour les images de produits
const uploadProductImages = multer({
  ...baseOptions,
  fileFilter: fileFilter(['image/jpeg', 'image/png']),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB par image
    files: 5, // Maximum 5 images par produit
  },
}).array('productImages', 5);

// Middleware pour gérer les erreurs d'upload
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    // Une erreur Multer s'est produite lors du téléchargement
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'La taille du fichier dépasse la limite autorisée',
        maxSize: `${err.limit / (1024 * 1024)}MB`
      });
    }
    
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: `Nombre maximum de fichiers dépassé (max: ${err.limit})`
      });
    }
    
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        message: 'Type de fichier non autorisé ou champ de formulaire incorrect'
      });
    }
  } else if (err) {
    // Une erreur inconnue s'est produite
    return res.status(400).json({
      success: false,
      message: err.message || 'Une erreur est survenue lors du téléchargement du fichier'
    });
  }
  
  // Si tout va bien, passer au middleware suivant
  next();
};

// Fonction pour traiter les images (redimensionnement, optimisation)
const processImage = async (filePath, options = {}) => {
  try {
    const { width = 1200, height = 800, quality = 80, format = 'jpeg' } = options;
    const outputPath = filePath;
    
    await sharp(filePath)
      .resize(width, height, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality, progressive: true })
      .png({ quality, progressive: true })
      .toFormat(format)
      .toFile(outputPath);
    
    return true;
  } catch (error) {
    console.error('Erreur lors du traitement de l\'image:', error);
    return false;
  }
};

// Fonction pour extraire le texte d'une image (OCR)
const extractTextFromImage = async (imagePath) => {
  const worker = createWorker({
    logger: m => console.log(m), // Optionnel: afficher les logs
  });
  
  try {
    await worker.load();
    await worker.loadLanguage('fra');
    await worker.initialize('fra');
    const { data: { text } } = await worker.recognize(imagePath);
    await worker.terminate();
    return text.trim();
  } catch (error) {
    console.error('Erreur lors de l\'extraction du texte:', error);
    await worker.terminate();
    return null;
  }
};

// Configuration spécifique pour les photos de ferme
const uploadFarmPhotos = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Type de fichier non autorisé. Seuls les fichiers JPEG, PNG et WebP sont acceptés.'), false);
    }
  }
}).array('farmPhotos', 10); // Jusqu'à 10 photos par ferme

// Exporter les middlewares et utilitaires
module.exports = {
  // Middlewares d'upload
  uploadProfileImage,
  uploadFarmImages,
  uploadFarmDocuments,
  uploadProductImages,
  uploadFarmPhotos,
  
  // Gestion des erreurs
  handleUploadError,
  
  // Utilitaires de traitement d'images
  processImage,
  extractTextFromImage,
  
  // Utilitaires multer
  upload: multer(baseOptions),
  single: (fieldName) => multer(baseOptions).single(fieldName),
  array: (fieldName, maxCount) => multer(baseOptions).array(fieldName, maxCount),
  fields: (fields) => multer(baseOptions).fields(fields),
  
  // Constantes
  UPLOAD_DIR,
  UPLOAD_PATHS
};
