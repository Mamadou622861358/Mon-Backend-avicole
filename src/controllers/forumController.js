/**
 * Contrôleur Forum - Gestion des forums de discussion
 */

const Forum = require("../models/Forum");

// Helper pagination simple
const buildPagination = (req) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// GET /api/forums
exports.getAllForums = async (req, res, next) => {
  try {
    const { page, limit, skip } = buildPagination(req);
    const {
      category,
      search,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const query = {};
    if (category) query.category = category;
    if (search) {
      const s = String(search || '').trim();
      if (s) {
        // Recherche plus permissive (contient, insensible à la casse) sur le titre et le contenu
        query.$or = [
          { title: { $regex: s, $options: 'i' } },
          { content: { $regex: s, $options: 'i' } },
        ];
      }
    }

    const [items, total] = await Promise.all([
      Forum.find(query)
        .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
        .skip(skip)
        .limit(limit)
        .populate("author", "firstName lastName"),
      Forum.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/forums/:id
exports.getForumById = async (req, res, next) => {
  try {
    const forum = await Forum.findById(req.params.id)
      .populate("author", "firstName lastName")
      .populate("replies.author", "firstName lastName");

    if (!forum) {
      return res
        .status(404)
        .json({ success: false, message: "Forum non trouvé" });
    }

    // Incrémente les vues sauf si explicitement désactivé par requête (ex: rechargement suite à like/réponse)
    if (!('noIncrementView' in req.query)) {
      await forum.incrementViews();
    }

    res.status(200).json({ success: true, data: forum });
  } catch (err) {
    next(err);
  }
};

// POST /api/forums
exports.createForum = async (req, res, next) => {
  try {
    const forum = await Forum.create({ ...req.body, author: req.user.id });
    await forum.populate("author", "firstName lastName");
    res
      .status(201)
      .json({ success: true, message: "Forum créé avec succès", data: forum });
  } catch (err) {
    next(err);
  }
};

// PUT /api/forums/:id
exports.updateForum = async (req, res, next) => {
  try {
    const forum = await Forum.findById(req.params.id);
    if (!forum)
      return res
        .status(404)
        .json({ success: false, message: "Forum non trouvé" });
    if (forum.author.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Non autorisé" });
    }

    const updated = await Forum.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate("author", "firstName lastName");

    res
      .status(200)
      .json({ success: true, message: "Forum mis à jour", data: updated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/forums/:id
exports.deleteForum = async (req, res, next) => {
  try {
    const forum = await Forum.findById(req.params.id);
    if (!forum)
      return res
        .status(404)
        .json({ success: false, message: "Forum non trouvé" });
    if (forum.author.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Non autorisé" });
    }
    await Forum.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: "Forum supprimé" });
  } catch (err) {
    next(err);
  }
};

// POST /api/forums/:id/replies
exports.addReply = async (req, res, next) => {
  try {
    const forum = await Forum.findById(req.params.id);
    if (!forum)
      return res
        .status(404)
        .json({ success: false, message: "Forum non trouvé" });
    if (forum.isClosed) {
      return res
        .status(400)
        .json({ success: false, message: "Ce forum est fermé" });
    }
    await forum.addReply(req.user.id, req.body.content);
    await forum.populate("replies.author", "firstName lastName");
    res
      .status(200)
      .json({ success: true, message: "Réponse ajoutée", data: forum });
  } catch (err) {
    next(err);
  }
};

// POST /api/forums/:id/like
exports.toggleLike = async (req, res, next) => {
  try {
    const forum = await Forum.findById(req.params.id);
    if (!forum)
      return res
        .status(404)
        .json({ success: false, message: "Forum non trouvé" });

    const liked = forum.likes.some((l) => l.user.toString() === req.user.id);
    if (liked) {
      await forum.removeLike(req.user.id);
    } else {
      await forum.addLike(req.user.id);
    }
    res
      .status(200)
      .json({ success: true, data: { likes: forum.likes.length } });
  } catch (err) {
    next(err);
  }
};

// GET /api/forums/category/:category
exports.getForumsByCategory = async (req, res, next) => {
  try {
    const { page, limit, skip } = buildPagination(req);
    const category = req.params.category;
    const [items, total] = await Promise.all([
      Forum.find({ category })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("author", "firstName lastName"),
      Forum.countDocuments({ category }),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/forums/search?q=...
exports.searchForums = async (req, res, next) => {
  try {
    const { page, limit, skip } = buildPagination(req);
    const q = req.query.q;
    if (!q)
      return res
        .status(400)
        .json({ success: false, message: "Le terme de recherche est requis" });

    const [items, total] = await Promise.all([
      Forum.find({ $text: { $search: q } }, { score: { $meta: "textScore" } })
        .sort({ score: { $meta: "textScore" } })
        .skip(skip)
        .limit(limit)
        .populate("author", "firstName lastName"),
      Forum.countDocuments({ $text: { $search: q } }),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};
