const User = require('../models/User');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs').promises;

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: '30d'
  });
};

exports.register = async (req, res) => {
  try {
    console.log('Données reçues:', req.body);
    console.log('Fichier reçu:', req.file);

    const { nom, prenom, email, telephone, adresse, password } = req.body;
    
    // Vérifier si l'utilisateur existe déjà
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'Cet email est déjà utilisé' });
    }

    // Gérer l'upload de la photo
    let photoPath = 'default-profile.png';
    if (req.file) {
      photoPath = req.file.filename;
    }

    // Créer le nouvel utilisateur
    const user = await User.create({
      nom,
      prenom,
      email,
      telephone,
      adresse,
      password,
      photo: photoPath,
      role: 'client'
    });

    // Générer le token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        photo: user.photo
      }
    });
  } catch (error) {
    console.error('Erreur d\'inscription:', error);
    res.status(500).json({ 
      message: 'Erreur lors de l\'inscription', 
      error: error.message 
    });
  }
};

// Middleware pour valider le format JSON et les champs de connexion
const validateLoginInput = (req, res, next) => {
  // Vérifier le Content-Type
  if (req.headers['content-type'] !== 'application/json') {
    return res.status(400).json({ 
      success: false, 
      message: 'Content-Type doit être application/json' 
    });
  }
  
  // Vérifier si le corps est une chaîne (cas où le parsing automatique a échoué)
  if (typeof req.body === 'string') {
    try {
      req.body = JSON.parse(req.body);
    } catch (error) {
      return res.status(400).json({ 
        success: false, 
        message: 'Format JSON invalide' 
      });
    }
  }
  
  // Vérifier les champs requis
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ 
      success: false,
      message: 'Veuillez fournir un email et un mot de passe' 
    });
  }
  
  // Valider le format de l'email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ 
      success: false,
      message: 'Veuillez fournir un email valide' 
    });
  }
  
  next();
};

exports.login = async (req, res) => {
  try {
    console.log('\n=== TENTATIVE DE CONNEXION ===');
    console.log('Headers de la requête:', JSON.stringify(req.headers, null, 2));
    console.log('Corps de la requête reçu:', JSON.stringify(req.body, null, 2));
    
    const { email, password } = req.body;
    
    // Validation basique
    if (!email || !password) {
      console.error('Erreur: Champs manquants');
      return res.status(400).json({
        success: false,
        message: 'Email et mot de passe sont requis',
        receivedData: { email: !!email, password: !!password }
      });
    }
    
    console.log(`Recherche de l'utilisateur avec l'email: ${email}`);
    
    // Vérification de l'utilisateur
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      console.error(`Erreur: Aucun utilisateur trouvé avec l'email: ${email}`);
      return res.status(401).json({
        success: false,
        message: 'Email ou mot de passe incorrect',
        error: 'Utilisateur non trouvé'
      });
    }
    
    console.log('Utilisateur trouvé:', user.email);
    console.log('Vérification du mot de passe...');
    
    // Vérification du mot de passe
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.error('Erreur: Mot de passe incorrect');
      return res.status(401).json({
        success: false,
        message: 'Email ou mot de passe incorrect'
      });
    }
    
    // Génération des tokens
    const token = generateToken(user._id);
    const refreshToken = generateToken(user._id, '7d');
    
    // Préparation de la réponse
    const userData = user.toObject();
    delete userData.password;
    
    console.log('Connexion réussie pour:', user.email);
    
    // Construire la réponse
    const responseData = {
      success: true,
      message: 'Connexion réussie',
      token,
      refreshToken,
      user: {
        id: user._id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        photo: user.photo
      }
    };
    
    return res.status(200).json(responseData);
  } catch (error) {
    console.error('Erreur lors de la connexion:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur lors de la connexion',
      ...(process.env.NODE_ENV === 'development' && {
        error: error.message,
        stack: error.stack
      })
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id; // Obtenu du middleware d'authentification
    const { nom, prenom, email, telephone, adresse } = req.body;

    // Vérifier si l'email est déjà utilisé par un autre utilisateur
    if (email) {
      const existingUser = await User.findOne({ email, _id: { $ne: userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Cet email est déjà utilisé' });
      }
    }

    const updateData = {
      nom,
      prenom,
      email,
      telephone,
      adresse,
      updatedAt: Date.now()
    };

    // Gérer l'upload de la nouvelle photo
    if (req.file) {
      const user = await User.findById(userId);
      if (user.photo !== 'default-profile.png') {
        // Supprimer l'ancienne photo
        const oldPhotoPath = path.join(__dirname, '../../uploads/profiles', user.photo);
        try {
          await fs.unlink(oldPhotoPath);
        } catch (error) {
          console.error('Erreur lors de la suppression de l\'ancienne photo:', error);
        }
      }
      updateData.photo = req.file.filename;
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      user: {
        id: updatedUser._id,
        nom: updatedUser.nom,
        prenom: updatedUser.prenom,
        email: updatedUser.email,
        role: updatedUser.role,
        photo: updatedUser.photo
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la mise à jour du profil', error: error.message });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    // Vérifier le refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    
    // Générer un nouveau token
    const newToken = generateToken(decoded.id);
    
    res.json({
      success: true,
      token: newToken
    });
  } catch (error) {
    res.status(401).json({ message: 'Token de rafraîchissement invalide', error: error.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.status(404).json({ message: 'Aucun utilisateur trouvé avec cet email' });
    }
    
    // Générer un token de réinitialisation
    const resetToken = jwt.sign({ id: user._id }, process.env.JWT_RESET_SECRET, { expiresIn: '1h' });
    
    // TODO: Envoyer l'email avec le lien de réinitialisation
    
    res.json({
      success: true,
      message: 'Instructions de réinitialisation envoyées par email'
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la demande de réinitialisation', error: error.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    
    // Vérifier le token de réinitialisation
    const decoded = jwt.verify(token, process.env.JWT_RESET_SECRET);
    
    // Mettre à jour le mot de passe
    const user = await User.findById(decoded.id);
    user.password = newPassword;
    await user.save();
    
    res.json({
      success: true,
      message: 'Mot de passe réinitialisé avec succès'
    });
  } catch (error) {
    res.status(401).json({ message: 'Token de réinitialisation invalide', error: error.message });
  }
};

exports.logout = async (req, res) => {
  try {
    // Note: Le token JWT sera invalidé côté client
    res.json({
      success: true,
      message: 'Déconnexion réussie'
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la déconnexion', error: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json({
      success: true,
      user: {
        id: user._id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        photo: user.photo
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération du profil', error: error.message });
  }
};

// Middleware de protection des routes
exports.protect = async (req, res, next) => {
  try {
    let token;
    
    // Récupérer le token depuis les headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Vous devez être connecté pour accéder à cette ressource'
      });
    }
    
    // Vérifier le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Récupérer l'utilisateur
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'L\'utilisateur associé à ce token n\'existe plus'
      });
    }
    
    // Attacher l'utilisateur à la requête
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token invalide'
    });
  }
};

// Middleware de restriction par rôle
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Vous n\'avez pas les permissions nécessaires pour accéder à cette ressource'
      });
    }
    next();
  };
};
