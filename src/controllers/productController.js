const Product = require('../models/Product');
const Category = require('../models/Category');
const Farm = require('../models/Farm');
const { deleteFile } = require('../utils/fileHelper');
const { validationResult } = require('express-validator');
const Review = require('../models/Review');

/**
 * Crée un nouveau produit
 * @route POST /api/products
 * @access Privé - Admin/Fermier
 */
const createProduct = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      name,
      description,
      type = 'physical',
      category,
      subcategories = [],
      tags = [],
      collections = [],
      basePrice = 0,
      compareAtPrice = 0,
      costPerItem = 0,
      taxCategory = 'standard',
      hasVariants = false,
      options = [],
      variants = [],
      weight = { value: 0, unit: 'kg' },
      dimensions = {
        length: { value: 0, unit: 'cm' },
        width: { value: 0, unit: 'cm' },
        height: { value: 0, unit: 'cm' }
      },
      farm,
      isFeatured = false,
      isBestSeller = false,
      isNew = true,
      isDigital = false,
      requiresShipping = true,
      isGiftCard = false,
      availableStartDate = new Date(),
      availableEndDate,
      seo = {}
    } = req.body;

    // Vérifier que la catégorie existe
    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      return res.status(400).json({ message: 'La catégorie spécifiée n\'existe pas' });
    }

    // Vérifier que la ferme existe
    const farmExists = await Farm.findById(farm);
    if (!farmExists) {
      return res.status(400).json({ message: 'La ferme spécifiée n\'existe pas' });
    }

    // Gestion des images téléchargées
    const images = req.files?.map(file => ({
      url: file.path,
      altText: file.originalname,
      position: 0,
      isDefault: false
    })) || [];

    // Créer le produit
    const product = new Product({
      name,
      description,
      seo: {
        title: seo.title || name,
        description: seo.description || description.substring(0, 160),
        slug: seo.slug || name.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-')
      },
      type,
      category,
      subcategories,
      tags,
      collections,
      basePrice: parseFloat(basePrice),
      compareAtPrice: parseFloat(compareAtPrice) || null,
      costPerItem: parseFloat(costPerItem) || 0,
      taxCategory,
      hasVariants,
      options,
      variants: hasVariants ? variants : [],
      images: images.length > 0 ? images : [],
      weight,
      dimensions,
      farm,
      creator: req.user._id,
      lastModifiedBy: req.user._id,
      isFeatured,
      isBestSeller,
      isNew,
      isDigital,
      requiresShipping,
      isGiftCard,
      availableStartDate: new Date(availableStartDate),
      availableEndDate: availableEndDate ? new Date(availableEndDate) : null
    });

    await product.save();
    
    // Populer les références pour la réponse
    const populatedProduct = await Product.findById(product._id)
      .populate('category', 'name slug')
      .populate('subcategories', 'name slug')
      .populate('collections', 'name slug')
      .populate('farm', 'name')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.status(201).json({
      success: true,
      data: populatedProduct,
      message: 'Produit créé avec succès'
    });
  } catch (error) {
    // Nettoyer les fichiers téléchargés en cas d'erreur
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => deleteFile(file.path));
    }
    
    console.error('Erreur lors de la création du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Récupère la liste des produits avec pagination et filtres
 * @route GET /api/products
 * @access Public
 */
const getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
      category,
      farm,
      status,
      minPrice,
      maxPrice,
      inStock,
      isFeatured,
      isBestSeller,
      isNew,
      tags
    } = req.query;

    const query = {};
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Construction de la requête de recherche
    if (search) {
      query.$text = { $search: search };
    }

    if (category) {
      query.category = category;
    }

    if (farm) {
      query.farm = farm;
    }

    if (status) {
      query.status = status;
    } else {
      query.status = { $ne: 'archived' }; // Par défaut, ne pas inclure les produits archivés
    }

    if (minPrice || maxPrice) {
      query.basePrice = {};
      if (minPrice) query.basePrice.$gte = parseFloat(minPrice);
      if (maxPrice) query.basePrice.$lte = parseFloat(maxPrice);
    }

    if (inStock === 'true') {
      query.$or = [
        { 'variants.quantity': { $gt: 0 } },
        { $and: [{ hasVariants: false }, { 'quantity': { $gt: 0 } }] }
      ];
    }

    if (isFeatured === 'true') query.isFeatured = true;
    if (isBestSeller === 'true') query.isBestSeller = true;
    if (isNew === 'true') query.isNew = true;

    if (tags) {
      const tagsArray = Array.isArray(tags) ? tags : [tags];
      query.tags = { $in: tagsArray };
    }

    // Exécution de la requête avec pagination
    const products = await Product.find(query)
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate('category', 'name slug')
      .populate('subcategories', 'name slug')
      .populate('farm', 'name slug')
      .populate('creator', 'firstName lastName')
      .lean();

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      data: products,
      meta: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des produits:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des produits',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Récupère un produit par son ID ou son slug
 * @route GET /api/products/:id
 * @access Public
 */
const getProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Vérifier si l'ID est un ObjectId valide ou un slug
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    
    let query;
    if (isObjectId) {
      query = { _id: id };
    } else {
      query = { 'seo.slug': id };
    }

    const product = await Product.findOne(query)
      .populate('category', 'name slug description')
      .populate('subcategories', 'name slug')
      .populate('collections', 'name slug')
      .populate('farm', 'name slug description')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Incrémenter le compteur de vues
    product.viewCount += 1;
    await product.save();

    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error('Erreur lors de la récupération du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Met à jour un produit existant
 * @route PUT /api/products/:id
 * @access Privé - Admin/Fermier
 */
const updateProduct = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const updateData = { ...req.body };
    
    // Récupérer le produit existant
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations (seul l'admin ou le créateur peut modifier)
    if (product.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    // Gestion des images
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map(file => ({
        url: file.path,
        altText: file.originalname,
        position: product.images.length,
        isDefault: false
      }));
      
      updateData.images = [...product.images, ...newImages];
    }

    // Mise à jour du slug SEO si le nom a changé
    if (updateData.name && updateData.name !== product.name) {
      updateData.seo = {
        ...product.seo,
        slug: updateData.name
          .toLowerCase()
          .replace(/[^\w\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/--+/g, '-')
          .replace(/^-+|-+$/g, '')
      };
    }

    // Mettre à jour le produit
    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { 
        ...updateData,
        lastModifiedBy: req.user._id,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug')
      .populate('subcategories', 'name slug')
      .populate('collections', 'name slug')
      .populate('farm', 'name')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.json({
      success: true,
      data: updatedProduct,
      message: 'Produit mis à jour avec succès'
    });
  } catch (error) {
    // Nettoyer les fichiers téléchargés en cas d'erreur
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => deleteFile(file.path));
    }
    
    console.error('Erreur lors de la mise à jour du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Supprime (archive) un produit
 * @route DELETE /api/products/:id
 * @access Privé - Admin/Fermier
 */
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Vérifier si le produit existe
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations (seul l'admin ou le créateur peut supprimer)
    if (product.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à supprimer ce produit'
      });
    }

    // Suppression logique (archivage)
    product.status = 'archived';
    product.lastModifiedBy = req.user._id;
    await product.save();

    res.json({
      success: true,
      message: 'Produit archivé avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de l\'archivage du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'archivage du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Supprime définitivement un produit (à utiliser avec précaution)
 * @route DELETE /api/products/:id/permanent
 * @access Privé - Admin uniquement
 */
const permanentDeleteProduct = async (req, res) => {
  try {
    // Vérifier que l'utilisateur est un administrateur
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Action non autorisée. Seul un administrateur peut effectuer cette action.'
      });
    }

    const { id } = req.params;
    
    // Vérifier si le produit existe
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Supprimer les fichiers associés
    if (product.images && product.images.length > 0) {
      product.images.forEach(image => {
        if (image.url) {
          deleteFile(image.url);
        }
      });
    }

    // Supprimer définitivement le produit
    await Product.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Produit supprimé définitivement avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression définitive du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression définitive du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Gère les variantes de produit
 * @route POST /api/products/:id/variants
 * @access Privé - Admin/Fermier
 */
const manageProductVariants = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, variant } = req.body;

    // Récupérer le produit
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations
    if (product.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    let updatedProduct;

    switch (action) {
      case 'add':
        // Vérifier si une variante avec le même SKU existe déjà
        const skuExists = product.variants.some(v => v.sku === variant.sku);
        if (skuExists) {
          return res.status(400).json({
            success: false,
            message: 'Une variante avec ce SKU existe déjà'
          });
        }
        
        product.variants.push(variant);
        product.hasVariants = true;
        updatedProduct = await product.save();
        break;

      case 'update':
        const variantIndex = product.variants.findIndex(v => v._id.toString() === variant._id);
        if (variantIndex === -1) {
          return res.status(404).json({
            success: false,
            message: 'Variante non trouvée'
          });
        }
        
        // Vérifier si le SKU est modifié et s'il est déjà utilisé
        if (variant.sku !== product.variants[variantIndex].sku) {
          const skuExists = product.variants.some((v, i) => i !== variantIndex && v.sku === variant.sku);
          if (skuExists) {
            return res.status(400).json({
              success: false,
              message: 'Une autre variante avec ce SKU existe déjà'
            });
          }
        }
        
        product.variants[variantIndex] = { ...product.variants[variantIndex].toObject(), ...variant };
        updatedProduct = await product.save();
        break;

      case 'remove':
        const removeIndex = product.variants.findIndex(v => v._id.toString() === variant._id);
        if (removeIndex === -1) {
          return res.status(404).json({
            success: false,
            message: 'Variante non trouvée'
          });
        }
        
        product.variants.splice(removeIndex, 1);
        product.hasVariants = product.variants.length > 0;
        updatedProduct = await product.save();
        break;

      default:
        return res.status(400).json({
          success: false,
          message: 'Action non valide. Utilisez "add", "update" ou "remove".'
        });
    }

    // Populer les références pour la réponse
    const populatedProduct = await Product.findById(updatedProduct._id)
      .populate('category', 'name slug')
      .populate('subcategories', 'name slug')
      .populate('farm', 'name')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.json({
      success: true,
      data: populatedProduct,
      message: `Variante ${action === 'add' ? 'ajoutée' : action === 'update' ? 'mise à jour' : 'supprimée'} avec succès`
    });
  } catch (error) {
    console.error('Erreur lors de la gestion des variantes de produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la gestion des variantes de produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Met à jour le statut d'un produit
 * @route PATCH /api/products/:id/status
 * @access Privé - Admin/Fermier
 */
const updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    // Vérifier que le statut est valide
    const validStatuses = ['draft', 'active', 'archived', 'out_of_stock'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Statut non valide. Utilisez l'un des statuts suivants: ${validStatuses.join(', ')}`
      });
    }

    // Mettre à jour le statut du produit
    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { 
        status,
        lastModifiedBy: req.user._id,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug')
      .populate('farm', 'name')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    res.json({
      success: true,
      data: updatedProduct,
      message: `Statut du produit mis à jour avec succès: ${status}`
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour du statut du produit:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du statut du produit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Met à jour l'inventaire d'un produit ou d'une variante
 * @route PATCH /api/products/:id/inventory
 * @access Privé - Admin/Fermier
 */
const updateInventory = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, variantId, quantity, location, notes } = req.body;

    // Vérifier que l'action est valide
    const validActions = ['add', 'remove', 'set'];
    if (!validActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: `Action non valide. Utilisez l'une des actions suivantes: ${validActions.join(', ')}`
      });
    }

    // Vérifier que la quantité est un nombre positif
    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty < 0) {
      return res.status(400).json({
        success: false,
        message: 'La quantité doit être un nombre positif'
      });
    }

    // Récupérer le produit
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }

    // Vérifier les autorisations
    if (product.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier ce produit'
      });
    }

    let updateQuery = {};
    let message = '';

    if (variantId) {
      // Mise à jour de l'inventaire d'une variante
      const variantIndex = product.variants.findIndex(v => v._id.toString() === variantId);
      if (variantIndex === -1) {
        return res.status(404).json({
          success: false,
          message: 'Variante non trouvée'
        });
      }

      const variant = product.variants[variantIndex];
      let newQuantity = variant.quantity;

      switch (action) {
        case 'add':
          newQuantity += qty;
          message = `Ajout de ${qty} unité(s) à l'inventaire de la variante`;
          break;
        case 'remove':
          newQuantity = Math.max(0, newQuantity - qty);
          message = `Retrait de ${qty} unité(s) de l'inventaire de la variante`;
          break;
        case 'set':
          newQuantity = qty;
          message = `Quantité de la variante mise à jour à ${qty}`;
          break;
      }

      updateQuery = {
        $set: {
          [`variants.${variantIndex}.quantity`]: newQuantity,
          lastModifiedBy: req.user._id,
          updatedAt: new Date()
        }
      };

      // Mettre à jour le statut du produit si nécessaire
      if (newQuantity === 0) {
        updateQuery.$set.status = 'out_of_stock';
      } else if (product.status === 'out_of_stock') {
        updateQuery.$set.status = 'active';
      }
    } else {
      // Mise à jour de l'inventaire du produit (pas de variantes)
      if (product.hasVariants) {
        return res.status(400).json({
          success: false,
          message: 'Ce produit utilise des variantes. Veuillez spécifier un variantId.'
        });
      }

      let newQuantity = product.quantity || 0;

      switch (action) {
        case 'add':
          newQuantity += qty;
          message = `Ajout de ${qty} unité(s) à l'inventaire du produit`;
          break;
        case 'remove':
          newQuantity = Math.max(0, newQuantity - qty);
          message = `Retrait de ${qty} unité(s) de l'inventaire du produit`;
          break;
        case 'set':
          newQuantity = qty;
          message = `Quantité du produit mise à jour à ${qty}`;
          break;
      }

      updateQuery = {
        $set: {
          quantity: newQuantity,
          lastModifiedBy: req.user._id,
          updatedAt: new Date()
        }
      };

      // Mettre à jour le statut du produit si nécessaire
      if (newQuantity === 0) {
        updateQuery.$set.status = 'out_of_stock';
      } else if (product.status === 'out_of_stock') {
        updateQuery.$set.status = 'active';
      }
    }

    // Enregistrer l'historique des mouvements de stock
    const inventoryMovement = {
      date: new Date(),
      user: req.user._id,
      action,
      quantity: qty,
      variantId,
      location,
      notes,
      previousQuantity: variantId 
        ? product.variants.find(v => v._id.toString() === variantId)?.quantity 
        : product.quantity
    };

    updateQuery.$push = { inventoryHistory: inventoryMovement };

    // Mettre à jour le produit
    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      updateQuery,
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug')
      .populate('farm', 'name')
      .populate('creator', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.json({
      success: true,
      data: updatedProduct,
      message: message || 'Inventaire mis à jour avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de l\'inventaire:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour de l\'inventaire',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Récupérer les avis d'un produit
 * @route   GET /api/products/:id/reviews
 * @access  Public
 */
const getProductReviews = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10, sortBy = 'newest', rating } = req.query;
    
    const options = {
      page: parseInt(page, 10),
      limit: Math.min(parseInt(limit, 10), 50),
      sort: { createdAt: sortBy === 'newest' ? -1 : 1 },
      populate: [
        { path: 'author', select: 'name photo' },
        { path: 'sellerReply.repliedBy', select: 'name photo' }
      ]
    };
    
    const query = {
      target: id,
      targetModel: 'Product',
      status: 'approved'
    };
    
    if (rating) {
      query.rating = parseInt(rating, 10);
    }
    
    const reviews = await Review.paginate(query, options);
    
    res.json({
      success: true,
      data: reviews.docs,
      pagination: {
        total: reviews.totalDocs,
        limit: reviews.limit,
        page: reviews.page,
        pages: reviews.totalPages
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la récupération des avis'
    });
  }
};

// Export des fonctions du contrôleur
module.exports = {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  permanentDeleteProduct,
  manageProductVariants,
  updateProductStatus,
  updateInventory,
  getProductReviews
};
