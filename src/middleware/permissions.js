/**
 * Middleware pour vérifier le rôle de l'utilisateur
 * @param {Array} allowedRoles - Tableau des rôles autorisés
 * @returns {Function} Middleware Express
 */
const checkUserRole = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      // Vérifier si l'utilisateur est authentifié
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Non autorisé - Utilisateur non authentifié',
        });
      }

      // Vérifier si l'utilisateur a un rôle valide
      if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
        return next(); // Aucune restriction de rôle
      }

      // Vérifier si le rôle de l'utilisateur est autorisé
      const userRole = req.user.role;
      if (!allowedRoles.includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Accès refusé - Droits insuffisants',
          requiredRoles: allowedRoles,
          userRole: userRole,
        });
      }

      // Si tout est bon, passer au middleware suivant
      next();
    } catch (error) {
      console.error('Erreur de vérification des permissions:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur de vérification des permissions',
        error: error.message,
      });
    }
  };
};

/**
 * Middleware pour vérifier la propriété ou le rôle admin
 * @param {String} modelName - Nom du modèle (ex: 'Farm', 'Product')
 * @param {String} idParam - Nom du paramètre d'URL contenant l'ID
 * @returns {Function} Middleware Express
 */
const checkOwnershipOrAdmin = (modelName, idParam = 'id') => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Non autorisé - Utilisateur non authentifié',
        });
      }

      // Les administrateurs ont un accès complet
      if (req.user.role === 'admin') {
        return next();
      }

      // Récupérer le modèle
      const Model = require(`../models/${modelName}`);
      const document = await Model.findById(req.params[idParam]);

      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Ressource non trouvée',
        });
      }

      // Vérifier si l'utilisateur est le propriétaire
      if (document.user && document.user.toString() === req.user.id) {
        return next();
      }

      // Vérifier pour les fermes (qui peuvent avoir un champ 'owner')
      if (document.owner && document.owner.toString() === req.user.id) {
        return next();
      }

      // Si aucun des cas ci-dessus n'est vrai, accès refusé
      return res.status(403).json({
        success: false,
        message: 'Accès refusé - Vous devez être le propriétaire ou un administrateur',
      });
    } catch (error) {
      console.error('Erreur de vérification de propriété:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur de vérification des droits de propriété',
        error: error.message,
      });
    }
  };
};

module.exports = {
  checkUserRole,
  checkOwnershipOrAdmin,
};
