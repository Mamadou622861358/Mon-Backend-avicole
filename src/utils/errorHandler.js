/**
 * Utilitaire de gestion des erreurs
 * Wrapper pour les fonctions asynchrones pour éviter les try/catch répétitifs
 */

const catchAsync = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  catchAsync,
};
