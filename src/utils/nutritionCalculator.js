/**
 * Calcule les informations nutritionnelles d'une formule alimentaire
 * à partir de ses ingrédients
 * @param {Array} ingredients - Tableau d'ingrédients avec leurs pourcentages
 * @returns {Object} - Informations nutritionnelles calculées
 */
const calculateNutritionalInfo = async (ingredients) => {
  // Initialiser les totaux
  const totals = {
    energy: 0,      // en kcal/100g
    protein: 0,     // en %
    fat: 0,         // en %
    fiber: 0,       // en %
    calcium: 0,     // en mg/100g
    phosphorus: 0   // en mg/100g
  };

  // Récupérer les informations nutritionnelles de chaque ingrédient
  for (const item of ingredients) {
    const ingredient = await Ingredient.findById(item.ingredient);
    if (!ingredient || !ingredient.nutritionalInfo) continue;

    const percentage = item.percentage / 100;
    const { nutritionalInfo } = ingredient;

    // Ajouter les valeurs nutritionnelles pondérées par le pourcentage
    if (nutritionalInfo.energy) totals.energy += nutritionalInfo.energy * percentage;
    if (nutritionalInfo.protein) totals.protein += nutritionalInfo.protein * percentage;
    if (nutritionalInfo.fat) totals.fat += nutritionalInfo.fat * percentage;
    if (nutritionalInfo.fiber) totals.fiber += nutritionalInfo.fiber * percentage;
    if (nutritionalInfo.calcium) totals.calcium += nutritionalInfo.calcium * percentage;
    if (nutritionalInfo.phosphorus) totals.phosphorus += nutritionalInfo.phosphorus * percentage;
  }

  return {
    energy: parseFloat(totals.energy.toFixed(1)),
    protein: parseFloat(totals.protein.toFixed(1)),
    fat: parseFloat(totals.fat.toFixed(1)),
    fiber: parseFloat(totals.fiber.toFixed(1)),
    calcium: Math.round(totals.calcium),
    phosphorus: Math.round(totals.phosphorus)
  };
};

/**
 * Vérifie si une formule alimentaire est équilibrée pour le type et le stade de croissance spécifiés
 * @param {Object} formula - Formule alimentaire à vérifier
 * @param {string} poultryType - Type de volaille (poulet_de_chair, poule_pondeuse, etc.)
 * @param {string} growthStage - Stade de croissance (demarrage, croissance, finition, ponte)
 * @returns {Object} - Résultat de la vérification avec des messages d'avertissement si nécessaire
 */
const checkFormulaBalance = (formula, poultryType, growthStage) => {
  const warnings = [];
  const { nutritionalInfo } = formula;
  
  // Définir les plages recommandées en fonction du type de volaille et du stade de croissance
  const requirements = getNutritionalRequirements(poultryType, growthStage);
  
  // Vérifier chaque nutriment
  if (nutritionalInfo.protein < requirements.protein.min) {
    warnings.push(`Teneur en protéines (${nutritionalInfo.protein}%) inférieure au minimum recommandé (${requirements.protein.min}%)`);
  } else if (nutritionalInfo.protein > requirements.protein.max) {
    warnings.push(`Teneur en protéines (${nutritionalInfo.protein}%) supérieure au maximum recommandé (${requirements.protein.max}%)`);
  }
  
  if (nutritionalInfo.energy < requirements.energy.min) {
    warnings.push(`Énergie (${nutritionalInfo.energy} kcal) inférieure au minimum recommandé (${requirements.energy.min} kcal)`);
  } else if (nutritionalInfo.energy > requirements.energy.max) {
    warnings.push(`Énergie (${nutritionalInfo.energy} kcal) supérieure au maximum recommandé (${requirements.energy.max} kcal)`);
  }
  
  // Vérifier le ratio calcium/phosphore (idéalement entre 1.5:1 et 2:1)
  const caPratio = nutritionalInfo.calcium / nutritionalInfo.phosphorus;
  if (caPratio < 1.2 || caPratio > 2.5) {
    warnings.push(`Le ratio Calcium/Phosphore (${caPratio.toFixed(1)}) est en dehors de la plage recommandée (1.2:1 - 2.5:1)`);
  }
  
  return {
    isBalanced: warnings.length === 0,
    warnings
  };
};

/**
 * Retourne les besoins nutritionnels recommandés en fonction du type de volaille et du stade de croissance
 * @param {string} poultryType - Type de volaille
 * @param {string} growthStage - Stade de croissance
 * @returns {Object} - Besoins nutritionnels recommandés
 */
const getNutritionalRequirements = (poultryType, growthStage) => {
  // Valeurs par défaut (à ajuster selon les besoins spécifiques)
  const requirements = {
    protein: { min: 18, max: 22 },
    energy: { min: 2800, max: 3200 }, // en kcal/kg
    calcium: { min: 0.8, max: 4.0 },  // %
    phosphorus: { min: 0.4, max: 0.7 } // %
  };

  // Ajuster en fonction du type de volaille et du stade de croissance
  if (poultryType === 'poulet_de_chair') {
    if (growthStage === 'demarrage') {
      requirements.protein = { min: 22, max: 24 };
      requirements.energy = { min: 3000, max: 3200 };
    } else if (growthStage === 'croissance') {
      requirements.protein = { min: 20, max: 22 };
      requirements.energy = { min: 3100, max: 3300 };
    } else if (growthStage === 'finition') {
      requirements.protein = { min: 18, max: 20 };
      requirements.energy = { min: 3200, max: 3400 };
    }
  } else if (poultryType === 'poule_pondeuse') {
    if (growthStage === 'croissance') {
      requirements.protein = { min: 16, max: 18 };
      requirements.energy = { min: 2800, max: 3000 };
      requirements.calcium = { min: 0.9, max: 1.0 };
    } else if (growthStage === 'ponte') {
      requirements.protein = { min: 16, max: 18 };
      requirements.energy = { min: 2800, max: 2900 };
      requirements.calcium = { min: 3.5, max: 4.0 };
    }
  }
  
  return requirements;
};

module.exports = {
  calculateNutritionalInfo,
  checkFormulaBalance,
  getNutritionalRequirements
};
