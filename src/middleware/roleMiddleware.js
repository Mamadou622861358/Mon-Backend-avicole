/**
 * Middleware pour vérifier si l'utilisateur est administrateur
 * @param {Object} req - Requête HTTP
 * @param {Object} res - Réponse HTTP
 * @param {Function} next - Fonction suivante
 * @returns {void}
 */
const isAdmin = (req, res, next) => {
  // Vérifier si l'utilisateur est authentifié et a le rôle admin
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  
  // Si l'utilisateur n'est pas admin, renvoyer une erreur 403 Forbidden
  return res.status(403).json({
    success: false,
    message: 'Accès refusé. Droits administrateur requis.'
  });
};

/**
 * Middleware pour vérifier si l'utilisateur est administrateur ou fermier
 * @param {Object} req - Requête HTTP
 * @param {Object} res - Réponse HTTP
 * @param {Function} next - Fonction suivante
 * @returns {void}
 */
const isAdminOrFarmer = (req, res, next) => {
  // Vérifier si l'utilisateur est authentifié et a le rôle admin ou fermier
  if (req.user && (req.user.role === 'admin' || req.user.role === 'farmer')) {
    return next();
  }
  
  // Si l'utilisateur n'a pas les droits, renvoyer une erreur 403 Forbidden
  return res.status(403).json({
    success: false,
    message: 'Accès refusé. Droits administrateur ou fermier requis.'
  });
};

/**
 * Middleware pour vérifier si l'utilisateur est le propriétaire de la ressource
 * @param {Object} req - Requête HTTP
 * @param {Object} res - Réponse HTTP
 * @param {Function} next - Fonction suivante
 * @param {String} modelName - Nom du modèle Mongoose
 * @param {String} idParam - Nom du paramètre d'ID dans la requête (par défaut: 'id')
 * @returns {Function} Middleware Express
 */
const isOwner = (modelName, idParam = 'id') => {
  return async (req, res, next) => {
    try {
      const Model = require(`../models/${modelName}`);
      const document = await Model.findById(req.params[idParam]);
      
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Ressource non trouvée'
        });
      }
      
      // Vérifier si l'utilisateur est le propriétaire ou un admin
      if (document.creator.toString() === req.user._id.toString() || req.user.role === 'admin') {
        return next();
      }
      
      // Si l'utilisateur n'est pas le propriétaire, renvoyer une erreur 403 Forbidden
      return res.status(403).json({
        success: false,
        message: 'Accès refusé. Vous devez être le propriétaire de cette ressource.'
      });
      
    } catch (error) {
      console.error('Erreur lors de la vérification des droits de propriété:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de la vérification des droits de propriété',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };
};

module.exports = {
  isAdmin,
  isAdminOrFarmer,
  isOwner
};
