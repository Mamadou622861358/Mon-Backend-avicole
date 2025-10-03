/**
 * Middleware de validation pour express-validator
 */

const { validationResult } = require("express-validator");

/**
 * Middleware pour gérer les erreurs de validation
 * @param {Object} req - Requête HTTP
 * @param {Object} res - Réponse HTTP
 * @param {Function} next - Fonction suivante
 * @returns {void}
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((error) => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value,
    }));

    return res.status(400).json({
      success: false,
      message: "Données invalides",
      errors: formattedErrors,
    });
  }

  next();
};

/**
 * Middleware de validation pour express-validator
 * @param {Object} req - Requête HTTP
 * @param {Object} res - Réponse HTTP
 * @param {Function} next - Fonction suivante
 * @returns {void}
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  
  if (errors.isEmpty()) {
    return next();
  }
  
  const extractedErrors = [];
  errors.array().map(err => extractedErrors.push({ [err.param]: err.msg }));
  
  return res.status(422).json({
    success: false,
    message: 'Erreur de validation',
    errors: extractedErrors
  });
};

module.exports = {
  handleValidationErrors,
  validate
};
