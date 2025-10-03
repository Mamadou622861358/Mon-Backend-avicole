const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const { UPLOAD_DIR, UPLOAD_PATHS, processImage } = require('../middleware/upload');
const Farm = require('../models/Farm');
const Product = require('../models/Product');
const { validationResult } = require('express-validator');

const unlinkAsync = promisify(fs.unlink);

/**
 * Supprime un fichier du système de fichiers
 * @param {string} filePath - Chemin complet du fichier à supprimer
 */
const deleteFile = async (filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      await unlinkAsync(filePath);
      return true;
    }
    return false;
  } catch (error) {
    console.error('Erreur lors de la suppression du fichier:', error);
    return false;
  }
};

/**
 * Nettoie les fichiers temporaires en cas d'erreur
 * @param {Array} files - Tableau de fichiers à nettoyer
 */
const cleanupFiles = async (files) => {
  if (!files || !Array.isArray(files)) return;
  
  for (const file of files) {
    if (file.path) {
      await deleteFile(file.path);
    }
  }
};

/**
 * Télécharge des images pour une ferme
 */
exports.uploadFarmImages = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucun fichier téléchargé'
      });
    }

    const farmId = req.params.farmId;
    const farm = await Farm.findById(farmId);

    if (!farm) {
      await cleanupFiles(req.files);
      return res.status(404).json({
        success: false,
        message: 'Ferme non trouvée'
      });
    }

    // Vérifier les autorisations
    if (req.user.role !== 'admin' && farm.owner.toString() !== req.user.id) {
      await cleanupFiles(req.files);
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier cette ferme'
      });
    }

    // Traiter chaque image téléchargée
    const processedImages = [];
    
    for (const file of req.files) {
      try {
        // Traiter l'image (redimensionnement, optimisation)
        await processImage(file.path, {
          width: 1200,
          height: 800,
          quality: 80,
          format: 'jpeg'
        });

        // Ajouter les métadonnées de l'image à la ferme
        const imageData = {
          url: `/uploads/farms/${path.basename(file.path)}`,
          filename: file.originalName,
          size: file.size,
          mimeType: file.mimetype,
          uploadedBy: req.user.id,
          uploadDate: new Date()
        };

        farm.images = farm.images || [];
        farm.images.push(imageData);
        processedImages.push(imageData);
      } catch (error) {
        console.error('Erreur lors du traitement de l\'image:', error);
        // Continuer avec les autres images même en cas d'erreur sur une seule
      }
    }

    // Enregistrer les modifications
    await farm.save();

    res.status(200).json({
      success: true,
      message: 'Images téléchargées avec succès',
      data: {
        images: processedImages,
        totalUploaded: processedImages.length
      }
    });
  } catch (error) {
    console.error('Erreur lors du téléchargement des images:', error);
    await cleanupFiles(req.files || []);
    next(error);
  }
};

/**
 * Supprime une image d'une ferme
 */
exports.deleteFarmImage = async (req, res, next) => {
  try {
    const { farmId, imageId } = req.params;
    
    const farm = await Farm.findById(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        message: 'Ferme non trouvée'
      });
    }

    // Vérifier les autorisations
    if (req.user.role !== 'admin' && farm.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier cette ferme'
      });
    }

    // Trouver l'image à supprimer
    const imageIndex = farm.images.findIndex(img => img._id.toString() === imageId);
    if (imageIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Image non trouvée'
      });
    }

    const imageToDelete = farm.images[imageIndex];
    const imagePath = path.join(process.cwd(), 'uploads', 'farms', path.basename(imageToDelete.url));

    // Supprimer l'image du système de fichiers
    await deleteFile(imagePath);

    // Supprimer l'image du tableau des images de la ferme
    farm.images.splice(imageIndex, 1);
    await farm.save();

    res.status(200).json({
      success: true,
      message: 'Image supprimée avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'image:', error);
    next(error);
  }
};

/**
 * Télécharge des images pour un produit
 */
exports.uploadProductImages = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucun fichier téléchargé'
      });
    }

    const productId = req.params.productId;
    const product = await Product.findById(productId);

    if (!product) {
      await cleanupFiles(req.files);
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations (seul le propriétaire ou un admin peut modifier)
    const farm = await Farm.findById(product.farm);
    if (req.user.role !== 'admin' && farm.owner.toString() !== req.user.id) {
      await cleanupFiles(req.files);
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    // Traiter chaque image téléchargée
    const processedImages = [];
    
    for (const file of req.files) {
      try {
        // Traiter l'image (redimensionnement, optimisation)
        await processImage(file.path, {
          width: 800,
          height: 800,
          quality: 85,
          format: 'jpeg'
        });

        // Ajouter les métadonnées de l'image au produit
        const imageData = {
          url: `/uploads/products/${path.basename(file.path)}`,
          filename: file.originalName,
          size: file.size,
          mimeType: file.mimetype,
          uploadedBy: req.user.id,
          uploadDate: new Date(),
          isFeatured: false
        };

        product.images = product.images || [];
        product.images.push(imageData);
        processedImages.push(imageData);
      } catch (error) {
        console.error('Erreur lors du traitement de l\'image:', error);
        // Continuer avec les autres images même en cas d'erreur sur une seule
      }
    }

    // Si c'est la première image, la définir comme image principale
    if (product.images.length === processedImages.length) {
      product.images[0].isFeatured = true;
    }

    // Enregistrer les modifications
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Images du produit téléchargées avec succès',
      data: {
        images: processedImages,
        totalUploaded: processedImages.length
      }
    });
  } catch (error) {
    console.error('Erreur lors du téléchargement des images du produit:', error);
    await cleanupFiles(req.files || []);
    next(error);
  }
};

/**
 * Supprime une image d'un produit
 */
exports.deleteProductImage = async (req, res, next) => {
  try {
    const { productId, imageId } = req.params;
    
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations (seul le propriétaire ou un admin peut supprimer)
    const farm = await Farm.findById(product.farm);
    if (req.user.role !== 'admin' && farm.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    // Trouver l'image à supprimer
    const imageIndex = product.images.findIndex(img => img._id.toString() === imageId);
    if (imageIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Image non trouvée'
      });
    }

    const imageToDelete = product.images[imageIndex];
    const imagePath = path.join(process.cwd(), 'uploads', 'products', path.basename(imageToDelete.url));

    // Supprimer l'image du système de fichiers
    await deleteFile(imagePath);

    // Vérifier si l'image supprimée était l'image principale
    const wasFeatured = imageToDelete.isFeatured;
    
    // Supprimer l'image du tableau des images du produit
    product.images.splice(imageIndex, 1);
    
    // Si l'image supprimée était l'image principale et qu'il reste des images,
    // définir la première image restante comme image principale
    if (wasFeatured && product.images.length > 0) {
      product.images[0].isFeatured = true;
    }
    
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Image du produit supprimée avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'image du produit:', error);
    next(error);
  }
};

/**
 * Définit une image comme image principale d'un produit
 */
exports.setFeaturedProductImage = async (req, res, next) => {
  try {
    const { productId, imageId } = req.params;
    
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations (seul le propriétaire ou un admin peut modifier)
    const farm = await Farm.findById(product.farm);
    if (req.user.role !== 'admin' && farm.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    // Vérifier si l'image existe
    const imageIndex = product.images.findIndex(img => img._id.toString() === imageId);
    if (imageIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Image non trouvée'
      });
    }

    // Réinitialiser toutes les images à isFeatured = false
    product.images.forEach(img => {
      img.isFeatured = false;
    });

    // Définir l'image sélectionnée comme image principale
    product.images[imageIndex].isFeatured = true;
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Image principale mise à jour avec succès',
      data: {
        featuredImage: product.images[imageIndex]
      }
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de l\'image principale:', error);
    next(error);
  }
};
