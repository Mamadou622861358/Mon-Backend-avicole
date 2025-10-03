const isAdmin = (req, res, next) => {
  try {
    // Vérifie si l'utilisateur est authentifié et a le rôle admin
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: "Accès refusé. Vous devez être administrateur pour accéder à cette ressource."
      });
    }
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la vérification des droits d'administrateur",
      error: error.message
    });
  }
};

module.exports = {isAdmin};