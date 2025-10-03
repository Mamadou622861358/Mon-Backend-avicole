const Collection = require("../models/Collection");
const { validationResult } = require("express-validator");

// GET /api/v1/collections
exports.getCollections = async (req, res) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: new RegExp(search, "i") },
        { slug: new RegExp(search, "i") },
        { description: new RegExp(search, "i") },
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [items, total] = await Promise.all([
      Collection.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Collection.countDocuments(query),
    ]);
    res.json({
      success: true,
      data: items,
      meta: { total, page: parseInt(page), limit: parseInt(limit) },
    });
  } catch (err) {
    res
      .status(500)
      .json({
        success: false,
        message: "Erreur lors de la récupération des collections",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
  }
};

// GET /api/v1/collections/:idOrSlug
exports.getCollection = async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
    const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };
    const doc = await Collection.findOne(query);
    if (!doc)
      return res
        .status(404)
        .json({ success: false, message: "Collection non trouvée" });
    res.json({ success: true, data: doc });
  } catch (err) {
    res
      .status(500)
      .json({
        success: false,
        message: "Erreur lors de la récupération de la collection",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
  }
};

// POST /api/v1/collections (admin)
exports.createCollection = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const { name, slug, description, tags = [], isActive = true } = req.body;
    const exists = await Collection.findOne({ slug });
    if (exists)
      return res
        .status(400)
        .json({ success: false, message: "Ce slug est déjà utilisé" });
    const created = await Collection.create({
      name,
      slug,
      description,
      tags,
      isActive,
    });
    res
      .status(201)
      .json({
        success: true,
        data: created,
        message: "Collection créée avec succès",
      });
  } catch (err) {
    res
      .status(500)
      .json({
        success: false,
        message: "Erreur lors de la création de la collection",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
  }
};

// PUT/PATCH /api/v1/collections/:id (admin)
exports.updateCollection = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};
    const updated = await Collection.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!updated)
      return res
        .status(404)
        .json({ success: false, message: "Collection non trouvée" });
    res.json({
      success: true,
      data: updated,
      message: "Collection mise à jour avec succès",
    });
  } catch (err) {
    res
      .status(500)
      .json({
        success: false,
        message: "Erreur lors de la mise à jour de la collection",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
  }
};

// DELETE /api/v1/collections/:id (admin)
exports.deleteCollection = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Collection.findByIdAndDelete(id);
    if (!deleted)
      return res
        .status(404)
        .json({ success: false, message: "Collection non trouvée" });
    res.json({ success: true, message: "Collection supprimée avec succès" });
  } catch (err) {
    res
      .status(500)
      .json({
        success: false,
        message: "Erreur lors de la suppression de la collection",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
  }
};
