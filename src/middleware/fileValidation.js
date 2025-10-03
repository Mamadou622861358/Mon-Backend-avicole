const config = require('../config');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

/**
 * Crée un middleware de validation de fichiers basé sur la configuration
 * @param {string} uploadType - Type d'upload (products, farms, profiles, documents)
 * @returns {Object} Configuration Multer
 */
const createUploadMiddleware = (uploadType) => {
  const uploadConfig = config.upload[uploadType];
  if (!uploadConfig) {
    throw new Error(`Type d'upload non valide: ${uploadType}`);
  }

  // Assurer que le dossier existe
  const uploadPath = path.join(process.cwd(), uploadConfig.path);
  if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
  }

  // Configuration du stockage
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + '-' + file.originalname);
    }
  });

  // Validation des fichiers
  const fileFilter = (req, file, cb) => {
    const allowedTypes = uploadConfig.allowedTypes.reduce((types, type) => {
      return [...types, ...config.upload.allowedTypes[type].mimeTypes];
    }, []);

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error(`Type de fichier non autorisé. Types acceptés: ${allowedTypes.join(', ')}`));
    }

    cb(null, true);
  };

  // Configuration Multer
  const upload = multer({
    storage,
    limits: {
      fileSize: uploadConfig.maxSize || config.upload.maxFileSize,
      files: uploadConfig.maxFiles
    },
    fileFilter
  });

  return {
    upload,
    processUpload: async (req, res, next) => {
      try {
        // Vérifier le nombre minimum de fichiers
        if (uploadConfig.minFiles && (!req.files || req.files.length < uploadConfig.minFiles)) {
          throw new Error(`Minimum ${uploadConfig.minFiles} fichier(s) requis`);
        }

        // Traitement des images si nécessaire
        if (uploadConfig.thumbnailSize && req.files) {
          const processPromises = req.files.map(async (file) => {
            const thumbPath = path.join(uploadPath, 'thumbnails', file.filename);
            
            // Créer le dossier des vignettes s'il n'existe pas
            if (!fs.existsSync(path.dirname(thumbPath))) {
              fs.mkdirSync(path.dirname(thumbPath), { recursive: true });
            }

            // Générer la vignette
            await sharp(file.path)
              .resize(uploadConfig.thumbnailSize.width, uploadConfig.thumbnailSize.height, {
                fit: 'cover',
                position: 'center'
              })
              .jpeg({ quality: 80 })
              .toFile(thumbPath);

            // Ajouter le chemin de la vignette au fichier
            file.thumbnail = path.join('thumbnails', file.filename);
          });

          await Promise.all(processPromises);
        }

        next();
      } catch (error) {
        // Nettoyer les fichiers en cas d'erreur
        if (req.files) {
          req.files.forEach(file => {
            fs.unlinkSync(file.path);
            const thumbPath = path.join(uploadPath, 'thumbnails', file.filename);
            if (fs.existsSync(thumbPath)) {
              fs.unlinkSync(thumbPath);
            }
          });
        }
        next(error);
      }
    }
  };
};

/**
 * Middleware de gestion des erreurs Multer
 */
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Le fichier est trop volumineux'
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Trop de fichiers'
      });
    }
  }
  
  res.status(400).json({
    success: false,
    message: err.message
  });
};

module.exports = {
  createUploadMiddleware,
  handleUploadError
};