const { validationResult } = require('express-validator');
const {
  Ingredient,
  FeedFormula,
  FeedingSchedule,
  WaterConsumption
} = require('../models/Food');
const Farm = require('../models/Farm');
const PoultryBatch = require('../models/PoultryBatch');
const User = require('../models/User');
const { calculateNutritionalInfo } = require('../utils/nutritionCalculator');

// Gestion des ingrédients

/**
 * Récupère tous les ingrédients
 */
exports.getIngredients = async (req, res, next) => {
  try {
    const ingredients = await Ingredient.find().sort({ name: 1 });
    res.status(200).json({
      success: true,
      count: ingredients.length,
      data: ingredients
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Récupère un ingrédient par son ID
 */
exports.getIngredientById = async (req, res, next) => {
  try {
    const ingredient = await Ingredient.findById(req.params.id);
    
    if (!ingredient) {
      return res.status(404).json({
        success: false,
        message: 'Ingrédient non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: ingredient
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Crée un nouvel ingrédient
 */
exports.createIngredient = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      name,
      description,
      unit,
      stockQuantity,
      minStockLevel,
      supplier,
      costPerUnit,
      nutritionalInfo
    } = req.body;

    // Vérifier si l'ingrédient existe déjà
    const existingIngredient = await Ingredient.findOne({ name });
    if (existingIngredient) {
      return res.status(400).json({
        success: false,
        message: 'Un ingrédient avec ce nom existe déjà'
      });
    }

    const ingredient = new Ingredient({
      name,
      description,
      unit,
      stockQuantity,
      minStockLevel,
      supplier,
      costPerUnit,
      nutritionalInfo,
      createdBy: req.user.id
    });

    await ingredient.save();

    res.status(201).json({
      success: true,
      data: ingredient
    });
  } catch (error) {
    console.error('Erreur lors de la création de l\'ingrédient:', error);
    next(error);
  }
};

/**
 * Met à jour un ingrédient existant
 */
exports.updateIngredient = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const updateData = { ...req.body, updatedBy: req.user.id };

    const ingredient = await Ingredient.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!ingredient) {
      return res.status(404).json({
        success: false,
        message: 'Ingrédient non trouvé'
      });
    }

    res.status(200).json({
      success: true,
      data: ingredient
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de l\'ingrédient:', error);
    next(error);
  }
};

/**
 * Supprime un ingrédient
 */
exports.deleteIngredient = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Vérifier si l'ingrédient est utilisé dans des formules
    const usedInFormulas = await FeedFormula.find({ 'ingredients.ingredient': id });
    
    if (usedInFormulas.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Impossible de supprimer cet ingrédient car il est utilisé dans une ou plusieurs formules'
      });
    }

    const ingredient = await Ingredient.findByIdAndDelete(id);

    if (!ingredient) {
      return res.status(404).json({
        success: false,
        message: 'Ingrédient non trouvé'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Ingrédient supprimé avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'ingrédient:', error);
    next(error);
  }
};

// Gestion des formules alimentaires

/**
 * Récupère toutes les formules alimentaires
 */
exports.getFeedFormulas = async (req, res, next) => {
  try {
    const formulas = await FeedFormula.find()
      .populate('ingredients.ingredient', 'name unit')
      .sort({ name: 1 });
      
    res.status(200).json({
      success: true,
      count: formulas.length,
      data: formulas
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Récupère une formule alimentaire par son ID
 */
exports.getFeedFormulaById = async (req, res, next) => {
  try {
    const formula = await FeedFormula.findById(req.params.id)
      .populate('ingredients.ingredient', 'name unit nutritionalValues');
      
    if (!formula) {
      return res.status(404).json({
        success: false,
        message: 'Formule alimentaire non trouvée'
      });
    }
    
    res.status(200).json({
      success: true,
      data: formula
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Crée une nouvelle formule alimentaire
 */
exports.createFeedFormula = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      name,
      description,
      poultryType,
      growthStage,
      ingredients,
      instructions
    } = req.body;

    // Vérifier si la formule existe déjà
    const existingFormula = await FeedFormula.findOne({ name });
    if (existingFormula) {
      return res.status(400).json({
        success: false,
        message: 'Une formule avec ce nom existe déjà'
      });
    }

    // Vérifier que la somme des pourcentages est de 100%
    const totalPercentage = ingredients.reduce((sum, item) => sum + item.percentage, 0);
    if (Math.abs(totalPercentage - 100) > 0.1) { // Tolérance de 0.1% pour les arrondis
      return res.status(400).json({
        success: false,
        message: 'La somme des pourcentages des ingrédients doit être égale à 100%'
      });
    }

    // Calculer les informations nutritionnelles
    const nutritionalInfo = await calculateNutritionalInfo(ingredients);

    const feedFormula = new FeedFormula({
      name,
      description,
      poultryType,
      growthStage,
      ingredients,
      nutritionalInfo,
      instructions,
      createdBy: req.user.id
    });

    await feedFormula.save();

    res.status(201).json({
      success: true,
      data: feedFormula
    });
  } catch (error) {
    console.error('Erreur lors de la création de la formule alimentaire:', error);
    next(error);
  }
};

/**
 * Met à jour une formule alimentaire existante
 */
exports.updateFeedFormula = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const updateData = { ...req.body, updatedBy: req.user.id };

    // Si des ingrédients sont mis à jour, recalculer les informations nutritionnelles
    if (updateData.ingredients) {
      // Vérifier que la somme des pourcentages est de 100%
      const totalPercentage = updateData.ingredients.reduce((sum, item) => sum + item.percentage, 0);
      if (Math.abs(totalPercentage - 100) > 0.1) {
        return res.status(400).json({
          success: false,
          message: 'La somme des pourcentages des ingrédients doit être égale à 100%'
        });
      }
      
      // Calculer les nouvelles informations nutritionnelles
      updateData.nutritionalInfo = await calculateNutritionalInfo(updateData.ingredients);
    }

    const feedFormula = await FeedFormula.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    )
    .populate('ingredients.ingredient', 'name unit');

    if (!feedFormula) {
      return res.status(404).json({
        success: false,
        message: 'Formule alimentaire non trouvée'
      });
    }

    res.status(200).json({
      success: true,
      data: feedFormula
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la formule alimentaire:', error);
    next(error);
  }
};

// Gestion des programmes d'alimentation

/**
 * Récupère les enregistrements d'alimentation
 */
exports.getFeedingRecords = async (req, res, next) => {
  try {
    const { farm, poultryBatch, startDate, endDate } = req.query;
    const query = {};
    
    if (farm) query.farm = farm;
    if (poultryBatch) query.poultryBatch = poultryBatch;
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    const records = await FeedingSchedule.find(query)
      .populate('farm', 'name')
      .populate('poultryBatch', 'batchNumber')
      .populate('feedFormula', 'name')
      .sort({ date: -1 });
      
    res.status(200).json({
      success: true,
      count: records.length,
      data: records
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Enregistre une session d'alimentation
 */
exports.recordFeeding = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      farm,
      poultryBatch,
      feedFormula,
      date,
      quantity,
      unit,
      notes
    } = req.body;

    // Vérifier que la ferme existe
    const farmExists = await Farm.findById(farm);
    if (!farmExists) {
      return res.status(404).json({
        success: false,
        message: 'Ferme non trouvée'
      });
    }

    // Vérifier que le lot de volailles existe et appartient à la ferme
    const batch = await PoultryBatch.findOne({
      _id: poultryBatch,
      farm: farm
    });

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Lot de volailles non trouvé ou n\'appartenant pas à cette ferme'
      });
    }

    // Vérifier que la formule existe
    const formula = await FeedFormula.findById(feedFormula);
    if (!formula) {
      return res.status(404).json({
        success: false,
        message: 'Formule alimentaire non trouvée'
      });
    }

    // Créer un nouvel enregistrement d'alimentation
    const feeding = new FeedingSchedule({
      farm,
      poultryBatch,
      feedFormula,
      date: date || Date.now(),
      quantity,
      unit,
      notes,
      recordedBy: req.user.id
    });

    await feeding.save();

    // Mettre à jour le stock des ingrédients
    await updateIngredientStock(formula.ingredients, quantity, 'subtract');

    res.status(201).json({
      success: true,
      data: feeding
    });
  } catch (error) {
    console.error('Erreur lors de l\'enregistrement de l\'alimentation:', error);
    next(error);
  }
};

// Gestion de la consommation d'eau

/**
 * Récupère les enregistrements de consommation d'eau
 */
exports.getWaterConsumptionRecords = async (req, res, next) => {
  try {
    const { farm, poultryBatch, startDate, endDate } = req.query;
    const query = {};
    
    if (farm) query.farm = farm;
    if (poultryBatch) query.poultryBatch = poultryBatch;
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    const records = await WaterConsumption.find(query)
      .populate('farm', 'name')
      .populate('poultryBatch', 'batchNumber')
      .sort({ date: -1 });
      
    res.status(200).json({
      success: true,
      count: records.length,
      data: records
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Enregistre la consommation d'eau
 */
exports.recordWaterConsumption = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      farm,
      poultryBatch,
      date,
      quantity,
      unit,
      notes
    } = req.body;

    // Vérifier que la ferme existe
    const farmExists = await Farm.findById(farm);
    if (!farmExists) {
      return res.status(404).json({
        success: false,
        message: 'Ferme non trouvée'
      });
    }

    // Vérifier que le lot de volailles existe et appartient à la ferme
    const batch = await PoultryBatch.findOne({
      _id: poultryBatch,
      farm: farm
    });

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Lot de volailles non trouvé ou n\'appartenant pas à cette ferme'
      });
    }

    const waterConsumption = new WaterConsumption({
      farm,
      poultryBatch,
      date: date || Date.now(),
      quantity,
      unit: unit || 'L',
      notes,
      recordedBy: req.user.id
    });

    await waterConsumption.save();

    res.status(201).json({
      success: true,
      data: waterConsumption
    });
  } catch (error) {
    console.error('Erreur lors de l\'enregistrement de la consommation d\'eau:', error);
    next(error);
  }
};

// Fonctions utilitaires

/**
 * Met à jour le stock des ingrédients après une distribution de nourriture
 * @param {Array} ingredients - Tableau d'ingrédients avec leurs quantités
 * @param {number} totalQuantity - Quantité totale de nourriture distribuée
 * @param {string} operation - 'add' ou 'subtract' pour ajouter ou soustraire du stock
 */
async function updateIngredientStock(ingredients, totalQuantity, operation = 'subtract') {
  for (const item of ingredients) {
    const ingredient = await Ingredient.findById(item.ingredient);
    if (!ingredient) continue;

    // Calculer la quantité à ajouter/soustraire
    const quantityToUpdate = (item.percentage / 100) * totalQuantity;
    
    if (operation === 'subtract') {
      ingredient.stockQuantity = Math.max(0, ingredient.stockQuantity - quantityToUpdate);
    } else {
      ingredient.stockQuantity += quantityToUpdate;
    }

    await ingredient.save();
  }
}
