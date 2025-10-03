const { Quote, IndustrialProject } = require("../models/Service");
const User = require("../models/User");
const { validationResult } = require("express-validator");

/**
 * Créer une demande de devis
 * @route POST /api/services/quotes
 * @access Privé
 */
const createQuote = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const quoteData = {
      ...req.body,
      client: req.user._id,
    };

    // Gérer les fichiers attachés
    if (req.files && req.files.length > 0) {
      quoteData.attachments = req.files.map((file) => ({
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        url: `/uploads/quotes/${file.filename}`,
      }));
    }

    const quote = new Quote(quoteData);
    await quote.save();

    // Notifier les admins de la nouvelle demande
    // TODO: Implémenter le système de notification

    res.status(201).json({
      success: true,
      data: quote,
      message: "Demande de devis créée avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la création du devis:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la création du devis",
    });
  }
};

/**
 * Obtenir les devis d'un client
 * @route GET /api/services/quotes
 * @access Privé
 */
const getQuotes = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, serviceType } = req.query;
    const userId = req.user._id;

    const filter = {};

    // Les clients ne voient que leurs devis, les admins voient tout
    if (req.user.role !== "admin") {
      filter.client = userId;
    }

    if (status) {
      filter.status = status;
    }

    if (serviceType) {
      filter.serviceType = serviceType;
    }

    const quotes = await Quote.find(filter)
      .populate("client", "name email phone")
      .populate("quote.provider", "name email")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Quote.countDocuments(filter);

    res.json({
      success: true,
      data: {
        quotes,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des devis:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération des devis",
    });
  }
};

/**
 * Obtenir un devis spécifique
 * @route GET /api/services/quotes/:id
 * @access Privé
 */
const getQuote = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const filter = { _id: id };

    // Les clients ne voient que leurs devis
    if (req.user.role !== "admin") {
      filter.client = userId;
    }

    const quote = await Quote.findOne(filter)
      .populate("client", "name email phone address")
      .populate("quote.provider", "name email phone")
      .populate("communications.from", "name avatar")
      .populate("communications.to", "name avatar");

    if (!quote) {
      return res.status(404).json({
        success: false,
        message: "Devis non trouvé",
      });
    }

    res.json({
      success: true,
      data: quote,
    });
  } catch (error) {
    console.error("Erreur lors de la récupération du devis:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération du devis",
    });
  }
};

/**
 * Mettre à jour le statut d'un devis
 * @route PUT /api/services/quotes/:id/status
 * @access Privé - Admin uniquement
 */
const updateQuoteStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé",
      });
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: "Devis non trouvé",
      });
    }

    await quote.updateStatus(status, req.user._id);

    res.json({
      success: true,
      message: "Statut mis à jour avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la mise à jour du statut:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la mise à jour du statut",
    });
  }
};

/**
 * Générer un devis (réponse du fournisseur)
 * @route POST /api/services/quotes/:id/generate
 * @access Privé - Admin uniquement
 */
const generateQuote = async (req, res) => {
  try {
    const { id } = req.params;
    const quoteData = req.body;

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé",
      });
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: "Devis non trouvé",
      });
    }

    await quote.generateQuote(quoteData, req.user._id);

    res.json({
      success: true,
      message: "Devis généré avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la génération du devis:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la génération du devis",
    });
  }
};

/**
 * Ajouter une communication à un devis
 * @route POST /api/services/quotes/:id/communications
 * @access Privé
 */
const addCommunication = async (req, res) => {
  try {
    const { id } = req.params;
    const { message, to } = req.body;
    const userId = req.user._id;

    const quote = await Quote.findById(id);
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: "Devis non trouvé",
      });
    }

    // Vérifier que l'utilisateur est autorisé (client ou admin)
    if (req.user.role !== "admin" && !quote.client.equals(userId)) {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé",
      });
    }

    let attachments = [];
    if (req.files && req.files.length > 0) {
      attachments = req.files.map(
        (file) => `/uploads/communications/${file.filename}`
      );
    }

    await quote.addCommunication(userId, to, message, attachments);

    res.json({
      success: true,
      message: "Communication ajoutée avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de l'ajout de la communication:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de l'ajout de la communication",
    });
  }
};

/**
 * Obtenir tous les projets industriels
 * @route GET /api/services/industrial-projects
 * @access Public
 */
const getIndustrialProjects = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      minPrice,
      maxPrice,
      search,
      featured,
    } = req.query;

    const filter = { status: "available" };

    if (category) {
      filter.category = category;
    }

    if (minPrice || maxPrice) {
      filter["pricing.basePrice"] = {};
      if (minPrice) filter["pricing.basePrice"].$gte = Number(minPrice);
      if (maxPrice) filter["pricing.basePrice"].$lte = Number(maxPrice);
    }

    if (featured === "true") {
      filter.featured = true;
    }

    let query = IndustrialProject.find(filter);

    if (search) {
      query = query.find({ $text: { $search: search } });
    }

    const projects = await query
      .sort({ featured: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await IndustrialProject.countDocuments(filter);

    res.json({
      success: true,
      data: {
        projects,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des projets:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération des projets",
    });
  }
};

/**
 * Obtenir un projet industriel spécifique
 * @route GET /api/services/industrial-projects/:id
 * @access Public
 */
const getIndustrialProject = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await IndustrialProject.findOne({
      _id: id,
      status: "available",
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Projet non trouvé",
      });
    }

    res.json({
      success: true,
      data: project,
    });
  } catch (error) {
    console.error("Erreur lors de la récupération du projet:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération du projet",
    });
  }
};

/**
 * Créer un projet industriel
 * @route POST /api/services/industrial-projects
 * @access Privé - Admin uniquement
 */
const createIndustrialProject = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé",
      });
    }

    const projectData = req.body;

    // Gérer les images téléchargées
    if (req.files && req.files.length > 0) {
      projectData.media = {
        images: req.files.map((file, index) => ({
          url: `/uploads/projects/${file.filename}`,
          caption: file.originalname,
          isPrimary: index === 0,
          category: "other",
        })),
      };
    }

    const project = new IndustrialProject(projectData);
    await project.save();

    res.status(201).json({
      success: true,
      data: project,
      message: "Projet industriel créé avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la création du projet:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la création du projet",
    });
  }
};

/**
 * Calculer le ROI pour un projet
 * @route POST /api/services/industrial-projects/:id/calculate-roi
 * @access Public
 */
const calculateROI = async (req, res) => {
  try {
    const { id } = req.params;
    const clientData = req.body;

    const project = await IndustrialProject.findById(id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Projet non trouvé",
      });
    }

    const roiData = project.calculateROI(clientData);

    res.json({
      success: true,
      data: roiData,
    });
  } catch (error) {
    console.error("Erreur lors du calcul du ROI:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors du calcul du ROI",
    });
  }
};

/**
 * Obtenir les statistiques des services
 * @route GET /api/services/stats
 * @access Privé - Admin uniquement
 */
const getServiceStats = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé",
      });
    }

    const [
      totalQuotes,
      pendingQuotes,
      acceptedQuotes,
      totalProjects,
      featuredProjects,
    ] = await Promise.all([
      Quote.countDocuments(),
      Quote.countDocuments({ status: "pending" }),
      Quote.countDocuments({ status: "accepted" }),
      IndustrialProject.countDocuments(),
      IndustrialProject.countDocuments({ featured: true }),
    ]);

    // Statistiques par type de service
    const quotesByType = await Quote.aggregate([
      {
        $group: {
          _id: "$serviceType",
          count: { $sum: 1 },
          avgBudget: { $avg: "$projectDetails.budget.max" },
        },
      },
    ]);

    // Statistiques par mois (6 derniers mois)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyStats = await Quote.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          quotes: { $sum: 1 },
          accepted: {
            $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] },
          },
        },
      },
      {
        $sort: { "_id.year": 1, "_id.month": 1 },
      },
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          totalQuotes,
          pendingQuotes,
          acceptedQuotes,
          totalProjects,
          featuredProjects,
        },
        quotesByType,
        monthlyStats,
      },
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des statistiques:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur lors de la récupération des statistiques",
    });
  }
};

module.exports = {
  createQuote,
  getQuotes,
  getQuote,
  updateQuoteStatus,
  generateQuote,
  addCommunication,
  getIndustrialProjects,
  getIndustrialProject,
  createIndustrialProject,
  calculateROI,
  getServiceStats,
};
