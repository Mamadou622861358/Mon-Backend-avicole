const User = require('../models/User');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const AppError = require('../utils/appError');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Fonction pour créer un token JWT
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

// Fonction pour créer et envoyer le token
const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  const cookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };

  // Suppression du mot de passe de la sortie
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

// Obtenir le profil de l'utilisateur connecté
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return next(new AppError('Aucun utilisateur trouvé avec cet ID', 404));
    }
    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Mettre à jour le profil utilisateur
exports.updateProfile = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updates = {};
    const allowedFields = ['name', 'email', 'phone', 'address', 'photo'];
    
    // Filtrer uniquement les champs autorisés
    Object.keys(req.body).forEach((field) => {
      if (allowedFields.includes(field)) {
        updates[field] = req.body[field];
      }
    });

    // Vérifier si l'email est déjà utilisé
    if (updates.email) {
      const existingUser = await User.findOne({ email: updates.email });
      if (existingUser && existingUser._id.toString() !== req.user.id) {
        return next(new AppError('Cet email est déjà utilisé', 400));
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return next(new AppError('Aucun utilisateur trouvé avec cet ID', 404));
    }

    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Mettre à jour le mot de passe
exports.updatePassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const user = await User.findById(req.user.id).select('+password');
    
    // Vérifier si le mot de passe actuel est correct
    const isMatch = await bcrypt.compare(req.body.currentPassword, user.password);
    if (!isMatch) {
      return next(new AppError('Le mot de passe actuel est incorrect', 401));
    }

    // Mettre à jour le mot de passe
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(req.body.newPassword, salt);
    await user.save();

    // Connecter l'utilisateur avec le nouveau token
    createSendToken(user, 200, res);
  } catch (error) {
    next(error);
  }
};

// Obtenir tous les utilisateurs (admin uniquement)
exports.getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password');
    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Créer un nouvel utilisateur (admin uniquement)
exports.createUser = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    // Vérifier si l'utilisateur existe déjà
    let user = await User.findOne({ email });
    if (user) {
      return next(new AppError('Un utilisateur avec cet email existe déjà', 400));
    }

    // Créer un nouvel utilisateur
    user = new User({
      name,
      email,
      password,
      role: role || 'buyer',
    });

    // Hacher le mot de passe
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    await user.save();

    // Répondre avec le token
    createSendToken(user, 201, res);
  } catch (error) {
    next(error);
  }
};

// Obtenir un utilisateur par ID (admin uniquement)
exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return next(new AppError('Aucun utilisateur trouvé avec cet ID', 404));
    }
    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Mettre à jour un utilisateur (admin uniquement)
exports.updateUser = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updates = {};
    const allowedFields = ['name', 'email', 'role', 'phone', 'address', 'isActive'];
    
    // Filtrer uniquement les champs autorisés
    Object.keys(req.body).forEach((field) => {
      if (allowedFields.includes(field)) {
        updates[field] = req.body[field];
      }
    });

    // Vérifier si l'email est déjà utilisé
    if (updates.email) {
      const existingUser = await User.findOne({ email: updates.email });
      if (existingUser && existingUser._id.toString() !== req.params.id) {
        return next(new AppError('Cet email est déjà utilisé', 400));
      }
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return next(new AppError('Aucun utilisateur trouvé avec cet ID', 404));
    }

    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Configuration multer pour l'upload d'images de profil
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/profiles/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées (jpeg, jpg, png, gif)'));
    }
  }
});

// Upload d'image de profil
exports.uploadProfilePhoto = upload.single('photo');

// Mettre à jour la photo de profil
exports.updateProfilePhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('Aucune image fournie', 400));
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new AppError('Utilisateur non trouvé', 404));
    }

    // Supprimer l'ancienne photo si elle existe
    if (user.avatar && user.avatar.startsWith('/uploads/profiles/')) {
      const oldPhotoPath = path.join(__dirname, '../../', user.avatar);
      if (fs.existsSync(oldPhotoPath)) {
        fs.unlinkSync(oldPhotoPath);
      }
    }

    // Mettre à jour l'avatar de l'utilisateur
    const photoUrl = `/uploads/profiles/${req.file.filename}`;
    user.avatar = photoUrl;
    await user.save();

    res.status(200).json({
      status: 'success',
      data: {
        avatar: photoUrl
      },
      message: 'Photo de profil mise à jour avec succès'
    });
  } catch (error) {
    // Supprimer le fichier uploadé en cas d'erreur
    if (req.file) {
      const filePath = path.join(__dirname, '../../uploads/profiles/', req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    next(error);
  }
};

// Supprimer la photo de profil
exports.deleteProfilePhoto = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new AppError('Utilisateur non trouvé', 404));
    }

    // Supprimer le fichier photo si il existe
    if (user.avatar && user.avatar.startsWith('/uploads/profiles/')) {
      const photoPath = path.join(__dirname, '../../', user.avatar);
      if (fs.existsSync(photoPath)) {
        fs.unlinkSync(photoPath);
      }
    }

    // Remettre l'avatar par défaut
    user.avatar = null;
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'Photo de profil supprimée avec succès'
    });
  } catch (error) {
    next(error);
  }
};

// Supprimer un utilisateur (admin uniquement)
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return next(new AppError('Aucun utilisateur trouvé avec cet ID', 404));
    }
    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};
