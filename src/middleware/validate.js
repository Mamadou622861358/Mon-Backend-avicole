const { validationResult } = require('express-validator');

/**
 * Middleware de validation pour express-validator
 * Vérifie les erreurs de validation et renvoie une réponse d'erreur si nécessaire
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Erreur de validation',
      errors: errors.array().map(err => ({
        field: err.param,
        message: err.msg,
        value: err.value
      }))
    });
  }
  
  next();
};

module.exports = { validate };
