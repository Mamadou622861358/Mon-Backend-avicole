const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const auth = require('../middleware/auth');
const { 
  uploadFarmImages, 
  deleteFarmImage,
  uploadProductImages,
  deleteProductImage,
  setFeaturedProductImage
} = require('../controllers/uploadController');
const { 
  uploadFarmImages: uploadFarmImagesMiddleware, 
  uploadProductImages: uploadProductImagesMiddleware,
  handleUploadError 
} = require('../middleware/upload');

// @route   POST /api/uploads/farms/:farmId/images
// @desc    Télécharger des images pour une ferme
// @access  Private (Propriétaire ou Admin)
router.post(
  '/farms/:farmId/images',
  [
    auth.authenticate,
    auth.authorize(['admin', 'farmer', 'producteur']),
    (req, res, next) => {
      uploadFarmImagesMiddleware(req, res, (err) => {
        if (err) {
          return res.status(400).json({ 
            success: false, 
            message: err.message 
          });
        }
        next();
      });
    }
  ],
  uploadFarmImages,
  handleUploadError
);

// @route   DELETE /api/uploads/farms/:farmId/images/:imageId
// @desc    Supprimer une image d'une ferme
// @access  Private (Propriétaire ou Admin)
router.delete(
  '/farms/:farmId/images/:imageId',
  [
    auth.authenticate,
    auth.authorize(['admin', 'farmer', 'producteur']),
    check('farmId', 'ID de ferme invalide').isMongoId(),
    check('imageId', 'ID d\'image invalide').isMongoId()
  ],
  deleteFarmImage
);

// @route   POST /api/uploads/products/:productId/images
// @desc    Télécharger des images pour un produit
// @access  Private (Propriétaire ou Admin)
router.post(
  '/products/:productId/images',
  [
    auth.authenticate,
    auth.authorize(['admin', 'farmer', 'producteur']),
    (req, res, next) => {
      uploadProductImagesMiddleware(req, res, (err) => {
        if (err) {
          return res.status(400).json({ 
            success: false, 
            message: err.message 
          });
        }
        next();
      });
    }
  ],
  uploadProductImages,
  handleUploadError
);

// @route   DELETE /api/uploads/products/:productId/images/:imageId
// @desc    Supprimer une image d'un produit
// @access  Private (Propriétaire ou Admin)
router.delete(
  '/products/:productId/images/:imageId',
  [
    auth.authenticate,
    auth.authorize(['admin', 'farmer', 'producteur']),
    check('productId', 'ID de produit invalide').isMongoId(),
    check('imageId', 'ID d\'image invalide').isMongoId()
  ],
  deleteProductImage
);

// @route   PUT /api/uploads/products/:productId/images/:imageId/set-featured
// @desc    Définir une image comme image principale d'un produit
// @access  Private (Propriétaire ou Admin)
router.put(
  '/products/:productId/images/:imageId/set-featured',
  [
    auth.authenticate,
    auth.authorize(['admin', 'farmer', 'producteur']),
    check('productId', 'ID de produit invalide').isMongoId(),
    check('imageId', 'ID d\'image invalide').isMongoId()
  ],
  setFeaturedProductImage
);

module.exports = router;
