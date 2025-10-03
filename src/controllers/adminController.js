const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Farm = require("../models/Farm");
const Review = require("../models/Review");
const Notification = require("../models/Notification");
const Animal = require("../models/Animal");
const Category = require("../models/Category");
const Delivery = require("../models/Delivery");
const Forum = require("../models/Forum");
const ForumCategory = require("../models/ForumCategory");
const FarmContact = require("../models/FarmContact");
const { Conversation, Message } = require("../models/Chat");
const { Quote, IndustrialProject } = require("../models/Service");
const QuoteRequest = require("../models/QuoteRequest");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const APIFeatures = require("../utils/apiFeatures");

// Helper: parse size string like "2 ha", "2 hectares", "2000 m2", "2000 m²" to area value+unit
function parseSizeToArea(input) {
  const result = { value: 0, unit: "m²" };
  if (!input) return result;
  const str = String(input).trim().toLowerCase();
  // Extract number (int/float)
  const numMatch = str.match(/([0-9]+(?:\.[0-9]+)?)/);
  const value = numMatch ? Number(numMatch[1]) : 0;
  // Detect unit
  let unit = "m²";
  if (/ha|hectare/.test(str)) unit = "ha";
  else if (/m2|m²|metre/.test(str)) unit = "m²";
  return { value: isNaN(value) ? 0 : value, unit };
}

/**
 * DASHBOARD & STATISTIQUES
 */

// Obtenir les statistiques du dashboard
exports.getDashboardStats = catchAsync(async (req, res, next) => {
  const { period = "30d" } = req.query;

  // Calculer la date de début selon la période
  const now = new Date();
  let startDate;

  switch (period) {
    case "7d":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "30d":
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case "90d":
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    case "1y":
      startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  // Statistiques générales
  const [
    totalUsers,
    totalProducts,
    totalOrders,
    totalFarms,
    totalReviews,
    newUsers,
    newOrders,
    pendingOrders,
    revenue,
  ] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    Order.countDocuments(),
    Farm.countDocuments(),
    Review.countDocuments(),
    User.countDocuments({ createdAt: { $gte: startDate } }),
    Order.countDocuments({ createdAt: { $gte: startDate } }),
    Order.countDocuments({ status: "pending" }),
    Order.aggregate([
      { $match: { createdAt: { $gte: startDate }, paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$totalAmount" } } },
    ]),
  ]);

  // Statistiques des commandes par statut
  const ordersByStatus = await Order.aggregate([
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  // Évolution des ventes par jour (derniers 30 jours)
  const salesEvolution = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate },
        paymentStatus: "paid",
      },
    },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
          day: { $dayOfMonth: "$createdAt" },
        },
        revenue: { $sum: "$totalAmount" },
        orders: { $sum: 1 },
      },
    },
    {
      $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 },
    },
  ]);

  // Top produits
  const topProducts = await Order.aggregate([
    { $match: { createdAt: { $gte: startDate } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        totalSold: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.totalPrice" },
      },
    },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    {
      $project: {
        name: "$product.name",
        category: "$product.category",
        totalSold: 1,
        revenue: 1,
      },
    },
    { $sort: { totalSold: -1 } },
    { $limit: 10 },
  ]);

  // Taux de conversion (livrées / total)
  const deliveredCount = await Order.countDocuments({ status: "delivered" });
  const conversionRate =
    totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;

  // Top clients (sur la période)
  const topClientsAgg = await Order.aggregate([
    { $match: { createdAt: { $gte: startDate } } },
    {
      $group: {
        _id: "$customer",
        orders: { $sum: 1 },
        amount: { $sum: "$totalAmount" },
      },
    },
    { $sort: { orders: -1, amount: -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        orders: 1,
        amount: 1,
        customer: {
          $ifNull: [
            "$user.name",
            { $ifNull: ["$user.email", { $toString: "$_id" }] },
          ],
        },
      },
    },
  ]);
  const topClients = topClientsAgg.map((c) => ({
    customer: c.customer,
    orders: c.orders,
    amount: c.amount,
  }));

  // Ventes par catégorie (sur la période)
  const salesByCategoryAgg = await Order.aggregate([
    { $match: { createdAt: { $gte: startDate } } },
    { $unwind: "$items" },
    {
      $lookup: {
        from: "products",
        localField: "items.product",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$product.category",
        quantity: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.totalPrice" },
      },
    },
    {
      $project: {
        category: { $ifNull: ["$_id", "Autres"] },
        quantity: 1,
        revenue: 1,
      },
    },
    { $sort: { revenue: -1 } },
  ]);
  const salesByCategory = salesByCategoryAgg.map((c) => ({
    category: c.category,
    quantity: c.quantity,
    revenue: c.revenue,
  }));

  res.status(200).json({
    status: "success",
    data: {
      overview: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalFarms,
        totalReviews,
        newUsers,
        newOrders,
        pendingOrders,
        revenue: revenue[0]?.total || 0,
        conversionRate,
      },
      ordersByStatus: ordersByStatus.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      salesEvolution,
      topProducts,
      topClients,
      salesByCategory,
    },
  });
});

// PUBLIC/AUTH: Obtenir les demandes du client courant
exports.getMyPublicQuotes = catchAsync(async (req, res, next) => {
  // Nécessite un utilisateur connecté pour identifier l'email/phone
  const user = req.user;
  const email = user?.email || '';
  const phone = user?.phone || user?.tel || '';
  if (!email && !phone) return next(new AppError('Authentification requise', 401));

  const filter = {};
  if (email) filter.email = email;
  if (phone) filter.phone = phone;

  const docs = await QuoteRequest.find(filter).sort({ createdAt: -1 }).lean();
  const data = docs.map((d) => ({
    id: d._id.toString(),
    fullName: d.fullName,
    email: d.email,
    phone: d.phone || '',
    category: d.category,
    itemsCount: Array.isArray(d.items) ? d.items.length : 0,
    budget: d.budget || null,
    status: d.status,
    createdAt: d.createdAt,
  }));
  res.status(200).json({ status: 'success', data });
});

// Créer un utilisateur (admin)
exports.createUser = catchAsync(async (req, res, next) => {
  const {
    email,
    password,
    prenom,
    nom,
    telephone,
    adresse,
    role = "client",
    isActive = true,
  } = req.body || {};
  if (!email) return next(new AppError("Email requis", 400));
  // Générer un mot de passe si absent (minimale)
  const pwd = password || Math.random().toString(36).slice(-10);
  let exists;
  try {
    exists = await User.findOne({ email });
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    if (
      msg.includes("failed to connect") ||
      msg.includes("buffering timed out")
    ) {
      return next(
        new AppError(
          "Base de données indisponible. Vérifiez la connexion MongoDB.",
          503
        )
      );
    }
    throw err;
  }
  if (exists)
    return next(new AppError("Un utilisateur avec cet email existe déjà", 409));
  let user;
  try {
    user = await User.create({
      email,
      password: pwd,
      prenom,
      nom,
      telephone,
      adresse,
      role,
      isActive,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return next(new AppError("Email déjà utilisé (duplicata).", 409));
    }
    if (err?.name === "ValidationError") {
      const details = Object.values(err.errors || {})
        .map((e) => e.message)
        .join("; ");
      return next(
        new AppError(
          `Données invalides: ${details || "Validation échouée"}`,
          400
        )
      );
    }
    const msg = String(err?.message || "").toLowerCase();
    if (
      msg.includes("failed to connect") ||
      msg.includes("buffering timed out")
    ) {
      return next(
        new AppError(
          "Base de données indisponible. Vérifiez la connexion MongoDB.",
          503
        )
      );
    }
    throw err;
  }
  const dto = {
    id: user._id.toString(),
    name: `${user.prenom || ""} ${user.nom || ""}`.trim() || user.email,
    email: user.email,
    phone: user.telephone || "",
    role: user.role || "client",
    location: user.adresse || "",
    status: user.isActive ? "active" : "suspended",
    createdAt: user.createdAt,
  };
  res.status(201).json({ status: "success", data: dto });
});

// Rapports utilisateurs: nombre d'utilisateurs par rôle
exports.getUsersReport = catchAsync(async (req, res, next) => {
  const { period = "30d" } = req.query;

  // Calculer la date de début selon la période
  const now = new Date();
  let startDate;

  switch (period) {
    case "7d":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "30d":
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case "90d":
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    case "1y":
      startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  const totalUsers = await User.countDocuments();
  const newUsers = await User.countDocuments({
    createdAt: { $gte: startDate },
  });

  res.status(200).json({ status: "success", data: { totalUsers, newUsers } });
});

// Rapports produits: top produits vendus (quantité, revenu)
exports.getProductsReport = catchAsync(async (req, res, next) => {
  const { startDate, endDate } = req.query;
  const match = {};
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }
  // Agrégation sur les commandes réelles
  const rows = await Order.aggregate([
    { $match: match },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        quantitySold: { $sum: { $ifNull: ["$items.quantity", 0] } },
        revenue: {
          $sum: {
            $cond: [
              { $gt: [{ $ifNull: ["$items.totalPrice", null] }, null] },
              { $ifNull: ["$items.totalPrice", 0] },
              {
                $multiply: [
                  { $ifNull: ["$items.unitPrice", 0] },
                  { $ifNull: ["$items.quantity", 0] },
                ],
              },
            ],
          },
        },
      },
    },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        name: "$product.name",
        category: "$product.category",
        quantitySold: 1,
        revenue: 1,
      },
    },
    { $sort: { revenue: -1 } },
  ]);
  res.status(200).json({ status: "success", data: rows });
});

// Rapports fermes: nombre de produits, commandes et revenus par ferme
exports.getFarmsReport = catchAsync(async (req, res, next) => {
  const { startDate, endDate } = req.query;
  const match = {};
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  // 1) Compter les produits par ferme
  const productsPerFarm = await Product.aggregate([
    { $group: { _id: "$farm", productsCount: { $sum: 1 } } },
  ]);
  const productsMap = new Map(
    productsPerFarm.map((r) => [(r._id || "").toString(), r.productsCount])
  );

  // 2) Agréger commandes vers revenus/commandes par ferme (via produit)
  const ordersAgg = await Order.aggregate([
    { $match: match },
    { $unwind: "$items" },
    {
      $lookup: {
        from: "products",
        localField: "items.product",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$product.farm",
        ordersCount: { $sum: 1 },
        revenue: {
          $sum: {
            $cond: [
              { $gt: [{ $ifNull: ["$items.totalPrice", null] }, null] },
              { $ifNull: ["$items.totalPrice", 0] },
              {
                $multiply: [
                  { $ifNull: ["$items.unitPrice", 0] },
                  { $ifNull: ["$items.quantity", 0] },
                ],
              },
            ],
          },
        },
      },
    },
    { $project: { _id: 1, ordersCount: 1, revenue: 1 } },
  ]);

  // 3) Joindre avec informations des fermes
  const farms = await Farm.find({
    _id: { $in: ordersAgg.map((r) => r._id).filter(Boolean) },
  })
    .select("_id name address")
    .lean();
  const farmMap = new Map(farms.map((f) => [f._id.toString(), f]));

  const data = ordersAgg
    .map((r) => {
      const id = (r._id || "").toString();
      const f = farmMap.get(id);
      return {
        id,
        name: f?.name || "Ferme inconnue",
        location: [f?.address?.city, f?.address?.region, f?.address?.country]
          .filter(Boolean)
          .join(", "),
        productsCount: productsMap.get(id) || 0,
        ordersCount: r.ordersCount || 0,
        revenue: r.revenue || 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  res.status(200).json({ status: "success", data });
});

// Export CSV pour les rapports (sales | products | farms)
exports.exportReportsCsv = catchAsync(async (req, res, next) => {
  const { type = "sales", startDate, endDate, includeUnpaid } = req.query;
  const params = { startDate, endDate };
  let rows = [];
  let headers = [];

  if (type === "products") {
    // Réutiliser l'agrégation produits
    const pr = await exports.getProductsReport(
      { query: params },
      {
        status: () => ({ json: (out) => out }),
      },
      next
    );
    const data = pr?.data || pr; // compat handler
    headers = ["ID", "Nom", "Catégorie", "Quantité vendue", "Revenu"];
    rows = (data || []).map((r) => [
      r.id || "",
      r.name || "",
      r.category || "",
      r.quantitySold || 0,
      r.revenue || 0,
    ]);
  } else if (type === "farms") {
    // Réutiliser l'agrégation fermes
    const fr = await exports.getFarmsReport(
      { query: params },
      {
        status: () => ({ json: (out) => out }),
      },
      next
    );
    const data = fr?.data || fr;
    headers = [
      "ID",
      "Ferme",
      "Localisation",
      "Produits",
      "Commandes",
      "Revenu",
    ];
    rows = (data || []).map((r) => [
      r.id || "",
      r.name || "",
      r.location || "",
      r.productsCount || 0,
      r.ordersCount || 0,
      r.revenue || 0,
    ]);
  } else {
    // sales par défaut
    const sr = await exports.getSalesReport(
      { query: { startDate, endDate, includeUnpaid } },
      {
        status: () => ({ json: (out) => out }),
      },
      next
    );
    const data = sr?.data?.salesData || sr?.data || [];
    headers = ["Période", "Revenu", "Commandes", "Panier moyen"];
    rows = (data || []).map((it) => {
      const label = it._id?.day
        ? `${it._id.day}/${it._id.month}/${it._id.year}`
        : it._id?.month
        ? `${it._id.month}/${it._id.year}`
        : it._id?.year || "";
      const aov =
        Number(it.totalOrders || 0) > 0
          ? Math.round(
              Number(it.totalRevenue || 0) / Number(it.totalOrders || 0)
            )
          : 0;
      return [
        label,
        Number(it.totalRevenue) || 0,
        Number(it.totalOrders) || 0,
        aov,
      ];
    });
  }

  const csvRows = [headers, ...rows];
  const csv = csvRows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v);
          return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(";")
    )
    .join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  const fileName = `report_${type}_${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.status(200).send("\uFEFF" + csv);
});

/**
 * GESTION DES CATÉGORIES (produits)
 */
exports.getAllCategories = catchAsync(async (req, res, next) => {
  const {
    q = "",
    isActive,
    page = 1,
    limit = 20,
    sort = "order",
    order = "asc",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);
  const filter = { isProductCategory: { $in: [true, undefined] } };
  const search = String(q || "").trim();
  if (search) {
    const rx = { $regex: search, $options: "i" };
    filter.$or = [{ name: rx }, { slug: rx }, { description: rx }];
  }
  if (typeof isActive !== "undefined" && isActive !== "all") {
    filter.isActive = String(isActive) === "true";
  }
  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Category.countDocuments(filter);
  const docs = await Category.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  res.status(200).json({
    status: "success",
    results: docs.length,
    total,
    data: docs,
    meta: {
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      limit: limitNum,
    },
  });
});

// Obtenir une catégorie par ID
exports.getCategory = catchAsync(async (req, res, next) => {
  const cat = await Category.findById(req.params.id).lean();
  if (!cat) return next(new AppError("Catégorie non trouvée", 404));
  res.status(200).json({ status: "success", data: cat });
});

// Créer une catégorie
exports.createCategory = catchAsync(async (req, res, next) => {
  const body = req.body || {};
  if (!String(body.name || "").trim())
    return next(new AppError("Le nom de la catégorie est requis", 400));
  const payload = {
    name: String(body.name).trim(),
    slug: String(body.slug || body.name)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .substring(0, 120),
    description: String(body.description || "").trim(),
    isActive: typeof body.isActive === "boolean" ? body.isActive : true,
    isProductCategory: true,
  };
  const created = await Category.create(payload);
  res.status(201).json({ status: "success", data: created });
});

// Mettre à jour une catégorie
exports.updateCategory = catchAsync(async (req, res, next) => {
  const patch = { ...req.body };
  if (patch.name) patch.name = String(patch.name).trim();
  if (patch.slug)
    patch.slug = String(patch.slug).trim().toLowerCase().replace(/\s+/g, "-");
  const updated = await Category.findByIdAndUpdate(req.params.id, patch, {
    new: true,
    runValidators: true,
  });
  if (!updated) return next(new AppError("Catégorie non trouvée", 404));
  res.status(200).json({ status: "success", data: updated });
});

// Supprimer une catégorie
exports.deleteCategory = catchAsync(async (req, res, next) => {
  const deleted = await Category.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError("Catégorie non trouvée", 404));
  res.status(204).json({ status: "success", data: null });
});

// ... rest of your code
// Intégrité: exposer les sources de données (mongo/json) pour le Dashboard/Modules
exports.getIntegritySummary = catchAsync(async (req, res, next) => {
  // Déterminer dynamiquement selon la présence des modèles/connexions.
  const mongoUp = !!require("mongoose").connection?.readyState;
  const source = mongoUp ? "mongo" : "json";
  const sources = {
    quotes: source,
    farmContacts: source,
    notifications: source,
    animals: source,
    deliveries: source,
    forums: source,
    products: source,
    users: source,
  };
  res
    .status(200)
    .json({ status: "success", sources, timestamp: new Date().toISOString() });
});

// Créer une ferme (normalisation frontend -> schéma Farm)
exports.createFarm = catchAsync(async (req, res, next) => {
  const {
    name = "",
    owner: ownerName = "",
    location = "",
    size = "",
    animals = 0,
    type = "Pondeuses",
    contact = "",
    status = "active",
  } = req.body || {};

  // Contrôles simples
  if (!String(name).trim())
    return next(new AppError("Le nom de la ferme est requis", 400));

  // Mapper type simple -> farmType[] du schéma
  let farmType = [];
  const t = String(type).toLowerCase();
  if (t.includes("pondeuse")) farmType.push("poules_pondeuses");
  if (t.includes("chair")) farmType.push("poulet_de_chair");
  if (t.includes("mixte")) farmType = ["poulet_de_chair", "poules_pondeuses"];
  if (farmType.length === 0) farmType = ["autre"];

  // Mapper owner: objetId user courant
  const ownerId = req.user?.id;
  if (!ownerId) return next(new AppError("Authentification requise", 401));

  // Contact minimal à partir des infos simples
  const contactFullName =
    String(ownerName || "Responsable").trim() || "Responsable";
  const contactPhone = String(contact || "00000000");
  const contactEmail = `${contactFullName
    .replace(/\s+/g, "")
    .toLowerCase()}@example.com`;

  // Adresse minimale depuis la chaîne location ("Ville, Région, Pays")
  const loc = String(location || "")
    .split(",")
    .map((s) => s.trim());
  const city = loc[0] || "Conakry";
  const region = loc[1] || "Conakry";
  const country = loc[2] || "Guinée";

  // Statut schéma
  const statusMap = {
    active: "actif",
    inactive: "inactif",
    maintenance: "en_pause",
  };
  const schemaStatus = statusMap[String(status).toLowerCase()] || "actif";

  const payload = {
    name: String(name).trim(),
    description: `Ferme ${String(name).trim()}`,
    contactPerson: {
      fullName: contactFullName,
      phone: contactPhone,
      email: contactEmail,
      role: "Propriétaire",
    },
    address: {
      street: "—",
      city,
      region,
      country,
    },
    farmType,
    capacity: {
      totalBirds: Number(animals) || 0,
      numberOfSheds: 0,
      area: (() => {
        const a = parseSizeToArea(size);
        return { value: a.value, unit: a.unit };
      })(),
    },
    owner: ownerId,
    status: schemaStatus,
    stats: { totalBirds: Number(animals) || 0 },
    createdBy: ownerId,
    updatedBy: ownerId,
  };

  try {
    const created = await Farm.create(payload);
    // DTO attendu par le frontend
    const area = created.capacity?.area || { value: 0, unit: "m²" };
    const dto = {
      id: created._id.toString(),
      name: created.name,
      owner: contactFullName,
      location: `${created.address.city}, ${created.address.region}, ${created.address.country}`,
      size: area.value ? `${area.value} ${area.unit || "m²"}` : size || "",
      animals: Number(animals) || 0,
      type,
      contact: contactPhone,
      status: status,
    };
    return res.status(201).json({ status: "success", data: dto });
  } catch (err) {
    if (err?.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return next(new AppError(messages.join("; "), 400));
    }
    return next(err);
  }
});

// Mettre à jour une ferme
exports.updateFarm = catchAsync(async (req, res, next) => {
  const {
    name,
    owner: ownerName,
    location,
    size,
    animals,
    type,
    contact,
    status,
  } = req.body || {};

  const patch = {};
  if (typeof name !== "undefined") patch.name = String(name).trim();
  if (typeof animals !== "undefined") {
    patch["capacity.totalBirds"] = Number(animals) || 0;
    patch["stats.totalBirds"] = Number(animals) || 0;
  }
  if (typeof type !== "undefined") {
    let farmType = [];
    const t = String(type).toLowerCase();
    if (t.includes("pondeuse")) farmType.push("poules_pondeuses");
    if (t.includes("chair")) farmType.push("poulet_de_chair");
    if (t.includes("mixte")) farmType = ["poulet_de_chair", "poules_pondeuses"];
    if (farmType.length === 0) farmType = ["autre"];
    patch.farmType = farmType;
  }
  if (typeof ownerName !== "undefined")
    patch["contactPerson.fullName"] = String(ownerName).trim();
  if (typeof contact !== "undefined")
    patch["contactPerson.phone"] = String(contact);
  if (typeof size !== "undefined") {
    const area = parseSizeToArea(size);
    patch["capacity.area.value"] = area.value;
    patch["capacity.area.unit"] = area.unit;
  }
  if (typeof location !== "undefined") {
    const loc = String(location || "")
      .split(",")
      .map((s) => s.trim());
    patch["address.city"] = loc[0] || "Conakry";
    patch["address.region"] = loc[1] || "Conakry";
    patch["address.country"] = loc[2] || "Guinée";
  }
  if (typeof status !== "undefined") {
    const statusMap = {
      active: "actif",
      inactive: "inactif",
      maintenance: "en_pause",
    };
    patch.status = statusMap[String(status).toLowerCase()] || "actif";
  }
  patch.updatedBy = req.user?.id;

  try {
    const farm = await Farm.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    });
    if (!farm) return next(new AppError("Ferme non trouvée", 404));
    // DTO frontend
    const area = farm.capacity?.area || { value: 0, unit: "m²" };
    const dto = {
      id: farm._id.toString(),
      name: farm.name,
      owner: farm.contactPerson?.fullName || ownerName || "",
      location: `${farm.address?.city || ""}, ${farm.address?.region || ""}, ${
        farm.address?.country || ""
      }`.replace(/^[,\s]+|[,\s]+$/g, ""),
      size: area.value ? `${area.value} ${area.unit || "m²"}` : size || "",
      animals: Number(farm.capacity?.totalBirds || 0),
      type: type || "Pondeuses",
      contact: farm.contactPerson?.phone || contact || "",
      status: status || "active",
    };
    return res.status(200).json({ status: "success", data: dto });
  } catch (err) {
    if (err?.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return next(new AppError(messages.join("; "), 400));
    }
    return next(err);
  }
});

// Supprimer une ferme
exports.deleteFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findByIdAndDelete(req.params.id);
  if (!farm) return next(new AppError("Ferme non trouvée", 404));
  res.status(204).json({ status: "success", data: null });
});

// Obtenir toutes les fermes avec filtres/pagination (DTO aligné frontend)
exports.getAllFarms = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  // Filtre
  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rex = { $regex: search, $options: "i" };
    filter.$or = [
      { name: rex },
      { "contactPerson.fullName": rex },
      { "address.city": rex },
      { "address.region": rex },
    ];
  }
  if (status && status !== "all") {
    const map = {
      active: "actif",
      inactive: "inactif",
      maintenance: "en_pause",
    };
    filter.status = map[String(status).toLowerCase()] || "actif";
  }

  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Farm.countDocuments(filter);
  const docs = await Farm.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();

  // Mapper DTO attendu par le frontend FarmsModule
  const data = docs.map((f) => ({
    id: f._id.toString(),
    name: f.name,
    owner: f.contactPerson?.fullName || "",
    location: [f.address?.city, f.address?.region, f.address?.country]
      .filter(Boolean)
      .join(", "),
    size: f.capacity?.area?.value
      ? `${f.capacity.area.value} ${f.capacity.area.unit || "m²"}`
      : "",
    animals: Number(f.capacity?.totalBirds || f.stats?.totalBirds || 0),
    type:
      Array.isArray(f.farmType) && f.farmType.length > 1
        ? "Mixte"
        : f.farmType?.[0] === "poules_pondeuses"
        ? "Pondeuses"
        : f.farmType?.[0] === "poulet_de_chair"
        ? "Poulets de chair"
        : "Autre",
    contact: f.contactPerson?.phone || "",
    status:
      f.status === "actif"
        ? "active"
        : f.status === "inactif"
        ? "inactive"
        : f.status === "en_pause"
        ? "maintenance"
        : "active",
  }));

  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  return res.status(200).json({
    status: "success",
    data,
    meta: {
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      limit: limitNum,
    },
  });
});

/**
 * GESTION DES UTILISATEURS
 */

// Obtenir tous les utilisateurs avec filtres et pagination
exports.getAllUsers = catchAsync(async (req, res, next) => {
  // Query params
  const {
    q = "",
    role = "all",
    status = "all",
    sort = "createdAt",
    order = "desc",
    page = 1,
    limit = 20,
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  // Build filter
  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rex = { $regex: search, $options: "i" };
    filter.$or = [
      { prenom: rex },
      { nom: rex },
      { email: rex },
      { telephone: rex },
      { adresse: rex },
    ];
  }
  if (role && role !== "all") {
    filter.role = String(role).toLowerCase();
  }
  if (status && status !== "all") {
    filter.isActive = status === "active";
  }

  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };

  const total = await User.countDocuments(filter);
  const docs = await User.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();

  const users = docs.map((u) => ({
    id: u._id.toString(),
    name: `${u.prenom || ""} ${u.nom || ""}`.trim() || u.email,
    email: u.email,
    phone: u.telephone || "",
    role: u.role || "client",
    location: u.adresse || "",
    status: u.isActive ? "active" : "suspended",
    createdAt: u.createdAt,
  }));

  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  res.status(200).json({
    status: "success",
    results: users.length,
    total,
    data: users,
    meta: {
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      limit: limitNum,
    },
  });
});

// Obtenir un utilisateur spécifique
exports.getUser = catchAsync(async (req, res, next) => {
  const u = await User.findById(req.params.id).lean();

  if (!u) {
    return next(new AppError("Utilisateur non trouvé", 404));
  }

  const user = {
    id: u._id.toString(),
    name: `${u.prenom || ""} ${u.nom || ""}`.trim() || u.email,
    email: u.email,
    phone: u.telephone || "",
    role: u.role || "client",
    location: u.adresse || "",
    status: u.isActive ? "active" : "suspended",
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };

  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  res.status(200).json({
    status: "success",
    data: { user },
  });
});

// (createUser naive duplicate removed; mapped version exported above)

// Mettre à jour un utilisateur
exports.updateUser = catchAsync(async (req, res, next) => {
  const user = await User.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    return next(new AppError("Utilisateur non trouvé", 404));
  }

  res.status(200).json({
    status: "success",
    data: {
      user,
    },
  });
});

/**
 * GESTION DES DEVIS (QUOTES)
 */

// Liste des demandes de devis (admin)
exports.getAllQuotes = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    type = "",
    period = "all",
    sort = "createdAt",
    order = "desc",
    page = 1,
    limit = 20,
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rx = { $regex: search, $options: "i" };
    filter.$or = [
      { fullName: rx },
      { email: rx },
      { phone: rx },
      { company: rx },
      { message: rx },
    ];
  }
  if (status && status !== "all") filter.status = status;
  if (type) filter.category = type;
  if (period && period !== "all") {
    const now = new Date();
    let start;
    if (period === "7d") start = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    else if (period === "30d")
      start = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    else if (period === "90d")
      start = new Date(now.getTime() - 90 * 24 * 3600 * 1000);
    else if (period === "1y")
      start = new Date(now.getTime() - 365 * 24 * 3600 * 1000);
    if (start) filter.createdAt = { $gte: start };
  }

  const sortSpec = {
    [String(sort)]: String(order).toLowerCase() === "asc" ? 1 : -1,
  };
  const total = await QuoteRequest.countDocuments(filter);
  const docs = await QuoteRequest.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("assignedTo", "prenom nom name email")
    .lean();

  const data = (docs || []).map((d) => ({
    id: d._id.toString(),
    fullName: d.fullName,
    email: d.email,
    phone: d.phone || "",
    company: d.company || "",
    category: d.category,
    itemsCount: Array.isArray(d.items) ? d.items.length : 0,
    budget: d.budget || null,
    status: d.status,
    assignedTo: d.assignedTo
      ? d.assignedTo.name ||
        `${d.assignedTo.prenom || ""} ${d.assignedTo.nom || ""}`.trim() ||
        d.assignedTo.email
      : "",
    createdAt: d.createdAt,
  }));

  res
    .status(200)
    .json({
      status: "success",
      data,
      meta: {
        total,
        page: pageNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
        limit: limitNum,
      },
    });
});

// Export CSV des demandes de devis (admin)
exports.exportQuotesCsv = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    type = "",
    period = "all",
    sort = "createdAt",
    order = "desc",
  } = req.query;
  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rx = { $regex: search, $options: "i" };
    filter.$or = [
      { fullName: rx },
      { email: rx },
      { phone: rx },
      { company: rx },
      { message: rx },
    ];
  }
  if (status && status !== "all") filter.status = status;
  if (type) filter.category = type;
  if (period && period !== "all") {
    const now = new Date();
    let start;
    if (period === "7d") start = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    else if (period === "30d")
      start = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    else if (period === "90d")
      start = new Date(now.getTime() - 90 * 24 * 3600 * 1000);
    else if (period === "1y")
      start = new Date(now.getTime() - 365 * 24 * 3600 * 1000);
    if (start) filter.createdAt = { $gte: start };
  }
  const sortSpec = {
    [String(sort)]: String(order).toLowerCase() === "asc" ? 1 : -1,
  };
  const docs = await QuoteRequest.find(filter).sort(sortSpec).lean();

  const rows = [
    [
      "ID",
      "Nom complet",
      "Email",
      "Téléphone",
      "Société",
      "Catégorie",
      "Nombre d'articles",
      "Budget",
      "Statut",
      "Créée le",
    ],
  ];
  for (const d of docs) {
    rows.push([
      d._id.toString(),
      d.fullName || "",
      d.email || "",
      d.phone || "",
      d.company || "",
      d.category || "",
      Array.isArray(d.items) ? d.items.length : 0,
      d.budget ?? "",
      d.status || "",
      d.createdAt ? new Date(d.createdAt).toISOString() : "",
    ]);
  }

  const csv = rows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v);
          return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(";")
    )
    .join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="quotes_export.csv"'
  );
  res.status(200).send("\uFEFF" + csv);
});

// Assigner une demande de devis à un admin
exports.assignQuote = catchAsync(async (req, res, next) => {
  const { assignedTo, userId, status } = req.body || {};
  const assignee = assignedTo || userId;
  const patch = {};
  if (assignee) patch.assignedTo = assignee;
  if (status) patch.status = status;
  if (!assignee && !status)
    return next(new AppError("Aucun changement fourni", 400));
  const doc = await QuoteRequest.findByIdAndUpdate(
    req.params.id,
    { $set: patch },
    { new: true, runValidators: true }
  ).populate("assignedTo", "prenom nom name email");
  if (!doc) return next(new AppError("Demande de devis non trouvée", 404));

  // Émission live
  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: "Devis assigné",
        message: `${doc.fullName} → ${
          doc.assignedTo?.name ||
          `${doc.assignedTo?.prenom || ""} ${
            doc.assignedTo?.nom || ""
          }`.trim() ||
          doc.assignedTo?.email ||
          "—"
        }`,
        type: "quote",
        data: { id: doc._id.toString(), status: doc.status },
      });
    }
  } catch {}

  const data = {
    id: doc._id.toString(),
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone || "",
    company: doc.company || "",
    category: doc.category,
    itemsCount: Array.isArray(doc.items) ? doc.items.length : 0,
    budget: doc.budget || null,
    status: doc.status,
    assignedTo: doc.assignedTo
      ? doc.assignedTo.name ||
        `${doc.assignedTo.prenom || ""} ${doc.assignedTo.nom || ""}`.trim() ||
        doc.assignedTo.email
      : "",
    createdAt: doc.createdAt,
  };
  res.status(200).json({ status: "success", data });
});

// PUBLIC: Créer une demande de devis
exports.createPublicQuote = catchAsync(async (req, res, next) => {
  const body = req.body || {};
  const payload = {
    fullName: String(body.fullName || body.name || "").trim(),
    email: String(body.email || "").trim(),
    phone: body.phone || "",
    company: body.company || "",
    category: body.category || "autre",
    items: Array.isArray(body.items) ? body.items : [],
    budget:
      body.budget !== undefined && body.budget !== null
        ? Number(body.budget)
        : null,
    message: body.message || "",
  };
  if (!payload.fullName || !payload.email)
    return next(new AppError("Nom complet et email requis", 400));
  const created = await QuoteRequest.create(payload);

  // Notifier les admins (option simple: notifier l'admin courant si connecté)
  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: "Nouvelle demande de devis",
        message: `${created.fullName} · ${created.category}`,
        type: "quote",
        data: { id: created._id.toString(), status: created.status },
      });
    }
  } catch {}

  res
    .status(201)
    .json({ status: "success", data: { id: created._id.toString() } });
});

// PUBLIC: Obtenir une demande de devis (lecture seule)
exports.getPublicQuote = catchAsync(async (req, res, next) => {
  const d = await QuoteRequest.findById(req.params.id).lean();
  if (!d) return next(new AppError("Demande de devis non trouvée", 404));
  res.status(200).json({
    status: "success",
    data: {
      id: d._id.toString(),
      fullName: d.fullName,
      email: d.email,
      phone: d.phone || "",
      company: d.company || "",
      category: d.category,
      items: Array.isArray(d.items) ? d.items : [],
      budget: d.budget || null,
      message: d.message || "",
      status: d.status,
      createdAt: d.createdAt,
    },
  });
});

// ADMIN: Mettre à jour le statut d'une demande de devis
exports.updateQuoteStatus = catchAsync(async (req, res, next) => {
  let { status } = req.body || {};
  if (!status) return next(new AppError("Statut requis", 400));
  // Mapping UI -> schéma
  if (status === "in_progress") status = "in_review";
  const allowed = new Set(["new", "in_review", "quoted", "rejected", "closed"]);
  if (!allowed.has(String(status)))
    return next(new AppError("Statut invalide", 400));

  const doc = await QuoteRequest.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true, runValidators: true }
  ).populate("assignedTo", "prenom nom name email");
  if (!doc) return next(new AppError("Demande de devis non trouvée", 404));

  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: "Statut devis mis à jour",
        message: `${doc.fullName} → ${doc.status}`,
        type: "quote",
        data: { id: doc._id.toString(), status: doc.status },
      });
    }
  } catch {}

  const data = {
    id: doc._id.toString(),
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone || "",
    company: doc.company || "",
    category: doc.category,
    itemsCount: Array.isArray(doc.items) ? doc.items.length : 0,
    budget: doc.budget || null,
    status: doc.status,
    assignedTo: doc.assignedTo
      ? doc.assignedTo.name ||
        `${doc.assignedTo.prenom || ""} ${doc.assignedTo.nom || ""}`.trim() ||
        doc.assignedTo.email
      : "",
    createdAt: doc.createdAt,
  };
  res.status(200).json({ status: "success", data });
});

// ADMIN: Ajouter une note interne
exports.addQuoteNote = catchAsync(async (req, res, next) => {
  const { text, author } = req.body || {};
  if (!text || !String(text).trim())
    return next(new AppError("Texte de note requis", 400));
  const note = {
    text: String(text).trim(),
    author: author || req.user?.email || "admin",
    createdAt: new Date(),
  };
  const doc = await QuoteRequest.findByIdAndUpdate(
    req.params.id,
    { $push: { notes: note } },
    { new: true }
  ).lean();
  if (!doc) return next(new AppError("Demande de devis non trouvée", 404));
  const dto = {
    id: doc._id.toString(),
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone || "",
    company: doc.company || "",
    category: doc.category,
    itemsCount: Array.isArray(doc.items) ? doc.items.length : 0,
    budget: doc.budget || null,
    status: doc.status,
    assignedTo: "",
    createdAt: doc.createdAt,
    notes: (doc.notes || []).map((n, i) => ({
      id:
        i + "_" + (n.createdAt ? new Date(n.createdAt).getTime() : Date.now()),
      text: n.text,
      author: n.author,
      createdAt: n.createdAt,
    })),
  };
  res.status(200).json({ status: "success", quote: dto });
});

// Supprimer un utilisateur
exports.deleteUser = catchAsync(async (req, res, next) => {
  const user = await User.findByIdAndDelete(req.params.id);

  if (!user) {
    return next(new AppError("Utilisateur non trouvé", 404));
  }

  res.status(204).json({
    status: "success",
    data: null,
  });
});

// Activer/Désactiver un utilisateur
exports.toggleUserStatus = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(new AppError("Utilisateur non trouvé", 404));
  }

  user.isActive = !user.isActive;
  await user.save();

  res.status(200).json({
    status: "success",
    data: {
      user,
    },
  });
});

/**
 * GESTION DES PRODUITS
 */

// Obtenir tous les produits
// Helpers catégories (produits)
const slugify = (str = "") =>
  String(str)
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/--+/g, "-")
    .replace(/^-+|-+$/g, "");

const findCategoryIdByName = async (name) => {
  if (!name) return null;
  const s = slugify(name);
  const cat = await Category.findOne({
    $or: [{ name: new RegExp(`^${name}$`, "i") }, { slug: s }],
    isProductCategory: { $in: [true, undefined] },
  }).lean();
  return cat?._id || null;
};

const resolveCategoryId = async (input) => {
  if (!input) return null;
  const { Types } = require("mongoose");
  if (Types.ObjectId.isValid(input)) return input;
  const existing = await findCategoryIdByName(input);
  if (existing) return existing;
  // Create a product category if not found
  const created = await Category.create({
    name: input,
    isProductCategory: true,
    isActive: true,
  });
  return created._id;
};

exports.getAllProducts = catchAsync(async (req, res, next) => {
  const {
    q = "",
    category = "all",
    status = "all",
    sort = "createdAt",
    order = "desc",
    page = 1,
    limit = 20,
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rex = { $regex: search, $options: "i" };
    filter.$or = [{ name: rex }, { category: rex }, { description: rex }];
  }
  if (category && category !== "all") {
    const isValidId = require("mongoose").Types.ObjectId.isValid(category);
    if (isValidId) filter.category = category;
    else {
      const foundId = await findCategoryIdByName(category);
      if (foundId) {
        filter.category = foundId;
      } else {
        // Fallback: support text categories stored separately
        const rexCat = { $regex: String(category), $options: "i" };
        filter.$or = [...(filter.$or || []), { categoryName: rexCat }];
      }
    }
  }
  if (status && status !== "all") filter.status = status; // assume 'active' | 'inactive'

  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };

  const total = await Product.countDocuments(filter);
  const docs = await Product.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();

  const products = docs.map((p) => {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    let stock = variants.reduce(
      (sum, v) => sum + (Number(v?.quantity) || 0),
      0
    );
    let minStock =
      variants.length > 0
        ? Math.min(...variants.map((v) => Number(v?.lowStockThreshold) || 0))
        : 0;
    if ((!variants || variants.length === 0 || stock === 0) && p.metadata) {
      const metaStock = Number(
        p.metadata.get ? p.metadata.get("stock") : p.metadata.stock
      );
      const metaMin = Number(
        p.metadata.get ? p.metadata.get("minStock") : p.metadata.minStock
      );
      if (!isNaN(metaStock)) stock = metaStock;
      if (!isNaN(metaMin)) minStock = metaMin;
    }
    const normalizedStatus = p.status === "active" ? "active" : "inactive";
    return {
      id: p._id.toString(),
      name: p.name,
      category: p.category,
      farm: p.farm,
      price: Number(p.basePrice) || 0,
      stock,
      minStock,
      sales: Number(p.purchaseCount) || 0,
      status: normalizedStatus,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  res.status(200).json({
    status: "success",
    results: products.length,
    total,
    data: products,
    meta: {
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      limit: limitNum,
    },
  });
});

// Obtenir un produit par ID
exports.getProduct = catchAsync(async (req, res, next) => {
  const p = await Product.findById(req.params.id).lean();
  if (!p) return next(new AppError("Produit non trouvé", 404));
  res.status(200).json({ status: "success", data: p });
});

// Créer un nouveau produit
exports.createProduct = catchAsync(async (req, res, next) => {
  const body = { ...req.body };
  if ("price" in body) {
    body.basePrice = Number(body.price) || 0;
    delete body.price;
  }
  if ("status" in body) {
    body.status = body.status === "active" ? "active" : "archived";
  }
  // Map stock/minStock vers metadata pour le mode simple (sans variantes)
  const meta =
    body.metadata && typeof body.metadata === "object"
      ? { ...body.metadata }
      : {};
  if (body.stock !== undefined) {
    meta.stock = Number(body.stock) || 0;
    delete body.stock;
  }
  if (body.minStock !== undefined) {
    meta.minStock = Number(body.minStock) || 0;
    delete body.minStock;
  }
  body.metadata = meta;
  // Nettoyage des champs non supportés par le schéma
  if ("hasVariants" in body) delete body.hasVariants;
  if ("variants" in body && !Array.isArray(body.variants)) delete body.variants;
  delete body.sales; // not in schema
  if (
    typeof body.category === "string" &&
    !require("mongoose").Types.ObjectId.isValid(body.category)
  ) {
    body.category = await resolveCategoryId(body.category);
  }
  // Champs requis par le schéma Produit
  if (!body.creator) body.creator = req.user?.id;
  if (!body.farm) {
    const anyFarm = await Farm.findOne().select("_id").lean();
    if (anyFarm?._id) body.farm = anyFarm._id;
    else
      return next(
        new AppError(
          "Aucune ferme disponible. Créez d'abord une ferme avant d'ajouter un produit.",
          400
        )
      );
  }
  // Normaliser les variantes si fournies
  if (Array.isArray(body.variants)) {
    body.variants = body.variants.map((v) => ({
      sku: String(v?.sku || "").toUpperCase(),
      name: v?.name || body.name || "Variante",
      options:
        v && typeof v.options === "object" ? v.options : { default: "unique" },
      price: Number(v?.price) || Number(body.basePrice) || 0,
      quantity: Number(v?.quantity) || 0,
      lowStockThreshold: Number(v?.lowStockThreshold) || 0,
      trackInventory: v?.trackInventory !== false,
      barcode: v?.barcode || undefined,
      images: Array.isArray(v?.images) ? v.images : undefined,
    }));
  }
  try {
    const product = await Product.create({
      ...body,
    });

    res.status(201).json({
      status: "success",
      data: {
        product,
      },
    });
  } catch (err) {
    if (err?.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return next(new AppError(messages.join("; "), 400));
    }
    if (err?.code === 11000) {
      // Duplicate key (ex: variants.sku unique)
      const fields = Object.keys(err.keyPattern || {}).join(", ");
      const msg = fields
        ? `Doublon de valeur unique sur: ${fields}`
        : "Doublon de valeur unique";
      return next(new AppError(msg, 400));
    }
    return next(err);
  }
});

// Mettre à jour un produit
exports.updateProduct = catchAsync(async (req, res, next) => {
  const patch = { ...req.body };
  if ("price" in patch) {
    patch.basePrice = Number(patch.price) || 0;
    delete patch.price;
  }
  if ("status" in patch) {
    patch.status = patch.status === "active" ? "active" : "archived";
  }
  // Map stock/minStock vers metadata pour le mode simple (sans variantes)
  const meta =
    patch.metadata && typeof patch.metadata === "object"
      ? { ...patch.metadata }
      : {};
  if (patch.stock !== undefined) {
    meta.stock = Number(patch.stock) || 0;
    delete patch.stock;
  }
  if (patch.minStock !== undefined) {
    meta.minStock = Number(patch.minStock) || 0;
    delete patch.minStock;
  }
  if (Object.keys(meta).length > 0) patch.metadata = meta;
  // Nettoyage des champs non supportés par le schéma
  if ("hasVariants" in patch) delete patch.hasVariants;
  if ("variants" in patch && !Array.isArray(patch.variants))
    delete patch.variants;
  delete patch.sales; // not in schema
  if (
    typeof patch.category === "string" &&
    !require("mongoose").Types.ObjectId.isValid(patch.category)
  ) {
    patch.category = await resolveCategoryId(patch.category);
  }
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return next(new AppError("Produit non trouvé", 404));
    }

    res.status(200).json({
      status: "success",
      data: {
        product,
      },
    });
  } catch (err) {
    if (err?.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return next(new AppError(messages.join("; "), 400));
    }
    return next(err);
  }
});

// Supprimer un produit
exports.deleteProduct = catchAsync(async (req, res, next) => {
  const product = await Product.findByIdAndDelete(req.params.id);

  if (!product) {
    return next(new AppError("Produit non trouvé", 404));
  }

  res.status(204).json({
    status: "success",
    data: null,
  });
});

// Approuver/Rejeter un produit
exports.moderateProduct = catchAsync(async (req, res, next) => {
  const { status, reason } = req.body;

  const product = await Product.findById(req.params.id);

  if (!product) {
    return next(new AppError("Produit non trouvé", 404));
  }

  product.status = status;
  if (reason) product.moderationReason = reason;
  product.moderatedBy = req.user.id;
  product.moderatedAt = new Date();

  await product.save();

  res.status(200).json({
    status: "success",
    data: {
      product,
    },
  });
});

/**
 * GESTION DES COMMANDES
 */

// Helper: normaliser une commande -> DTO plat attendu par l'UI
const normalizeOrderDTO = (o) => {
  if (!o) return null;
  const any = (k, def = "") => (o && o[k] !== undefined ? o[k] : def);
  const customerObj =
    o && o.customer && typeof o.customer === "object" ? o.customer : null;
  const customer = customerObj
    ? customerObj.name ||
      `${customerObj.prenom || ""} ${customerObj.nom || ""}`.trim() ||
      customerObj.email ||
      customerObj._id
    : o.customerName || o.customer || "—";
  const email = customerObj ? customerObj.email || "" : o.email || "";
  const itemsArr = Array.isArray(o.items) ? o.items : [];
  const itemsCount =
    Number(any("itemsCount", itemsArr.length || Number(o.items) || 0)) || 0;
  const products = itemsArr
    .map((it) => it?.product?.name || it?.name)
    .filter(Boolean)
    .join(", ");
  const total = Number(o.totalAmount || o.total || 0) || 0;
  const status = o.status || "pending";
  const dt = o.date || o.createdAt;
  const date = dt ? new Date(dt).toISOString().split("T")[0] : "";
  let location = o.location || "";
  const shipping = o.shipping || o.shippingAddress || o.address;
  if (!location && shipping && typeof shipping === "object") {
    location = [
      shipping.city,
      shipping.region || shipping.state,
      shipping.country,
    ]
      .filter(Boolean)
      .join(", ");
  }
  const notes = o.notes || "";
  return {
    id: (o._id || o.id).toString(),
    customer,
    email,
    items: itemsCount,
    products,
    total,
    status,
    date,
    location,
    notes,
    tax: Number(o.tax || 0) || 0,
    shippingCost: Number(o.shippingCost || 0) || 0,
    paymentMethod: o.paymentMethod || "cod",
    paymentStatus: o.paymentStatus || "pending",
  };
};

// Obtenir toutes les commandes (DTO + meta)
exports.getAllOrders = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
    q = "",
    status = "all",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  const filter = {};
  const search = String(q || "").trim();
  if (search) {
    const rx = { $regex: search, $options: "i" };
    filter.$or = [{ "customer.name": rx }, { customerName: rx }, { email: rx }];
  }
  if (status && status !== "all") filter.status = status;

  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Order.countDocuments(filter);
  const docs = await Order.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("customer", "name email phone")
    .populate("items.product", "name images category")
    .lean();

  const data = docs.map(normalizeOrderDTO).filter(Boolean);
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  return res
    .status(200)
    .json({
      status: "success",
      data,
      meta: {
        total,
        page: pageNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
        limit: limitNum,
      },
    });
});

// Créer une commande (payload simple -> schéma, puis DTO)
exports.createOrder = catchAsync(async (req, res, next) => {
  const body = req.body || {};
  // Normalisation des champs simples provenant du front
  const totalAmount = Number(body.total) || Number(body.totalAmount) || 0;
  const itemsCount = Number(body.items) || Number(body.itemsCount) || 0;
  const status = body.status || "pending";
  const notes = body.notes || "";
  const dateIso = body.date
    ? new Date(body.date).toISOString()
    : new Date().toISOString();

  // Résoudre le client: si fourni (id/email), sinon utilisateur courant, sinon un utilisateur existant
  let customerId = null;
  if (body.customer) {
    try {
      const { Types } = require("mongoose");
      if (Types.ObjectId.isValid(body.customer)) customerId = body.customer;
      else if (typeof body.customer === "string") {
        const email = body.customer.trim();
        if (email.includes("@")) {
          const u = await User.findOne({ email }).select("_id").lean();
          if (u?._id) customerId = u._id;
        }
      }
    } catch {}
  }
  if (!customerId) customerId = req.user?.id;
  if (!customerId) {
    const anyUser = await User.findOne().select("_id email").lean();
    if (anyUser?._id) customerId = anyUser._id;
  }
  if (!customerId)
    return next(
      new AppError(
        "Aucun client disponible pour créer la commande (token requis)",
        400
      )
    );

  let items = [];
  let subtotal = 0;
  if (
    Array.isArray(body.items) &&
    body.items.length > 0 &&
    typeof body.items[0] === "object"
  ) {
    // Utiliser les items détaillés du frontend
    const prodIds = body.items.map((it) => it.product).filter(Boolean);
    if (prodIds.length === 0)
      return next(new AppError("Aucun produit fourni dans les items", 400));
    // Optionnel: vérifier existence d'au moins un produit
    const existing = await Product.find({ _id: { $in: prodIds } })
      .select("_id basePrice")
      .lean();
    const existingSet = new Set(existing.map((p) => String(p._id)));
    items = body.items
      .map((it) => {
        const q = Math.max(Number(it.quantity) || 1, 1);
        const up = Number(it.unitPrice);
        const unit =
          !isNaN(up) && up >= 0
            ? up
            : existing.find((p) => String(p._id) === String(it.product))
                ?.basePrice || 0;
        const tp = Math.round(unit * q * 100) / 100;
        return {
          product: it.product,
          quantity: q,
          unitPrice: unit,
          totalPrice: tp,
        };
      })
      .filter((it) => existingSet.has(String(it.product)));
    if (items.length === 0)
      return next(new AppError("Les produits fournis sont invalides", 400));
    subtotal = items.reduce((s, it) => s + (Number(it.totalPrice) || 0), 0);
  } else {
    // Résoudre un produit pour créer une ligne minimale (schéma exige un product ref)
    let productId = null;
    const anyProduct = await Product.findOne()
      .select("_id name basePrice")
      .lean();
    if (anyProduct?._id) productId = anyProduct._id;
    if (!productId)
      return next(
        new AppError("Aucun produit disponible. Créez d'abord un produit.", 400)
      );
    const qty = Math.max(itemsCount || 1, 1);
    const unitPrice =
      qty > 0 ? Math.round((totalAmount / qty) * 100) / 100 : totalAmount;
    items = [
      {
        product: productId,
        quantity: qty,
        unitPrice,
        totalPrice: Math.round(unitPrice * qty * 100) / 100,
      },
    ];
    subtotal = items.reduce((s, it) => s + (Number(it.totalPrice) || 0), 0);
  }
  const tax = Number(body.tax) || 0;
  const shippingCost = Number(body.shippingCost) || 0;
  const finalTotal =
    Number.isFinite(totalAmount) && totalAmount > 0
      ? totalAmount
      : subtotal + tax + shippingCost;

  // Adresse d'expédition minimale à partir de location
  const location = String(body.location || "").trim();
  const loc = location.split(",").map((s) => s.trim());
  const userDoc = await User.findById(customerId)
    .lean()
    .catch(() => null);
  const firstName = userDoc?.prenom || "Client";
  const lastName = userDoc?.nom || "Anonyme";
  const phone = userDoc?.telephone || "+224000000000";

  const shippingAddress = {
    firstName,
    lastName,
    address: loc[0] || "Adresse non renseignée",
    city: loc[1] || "Conakry",
    district: loc[2] || "Conakry",
    phone,
  };

  const payload = {
    customer: customerId,
    items,
    subtotal,
    tax,
    shippingCost,
    totalAmount: finalTotal,
    currency: "GNF",
    status,
    paymentMethod: body.paymentMethod || "cod",
    paymentStatus: body.paymentStatus || "pending",
    shippingAddress,
    notes,
    createdAt: dateIso,
  };

  const created = await Order.create(payload);
  const dto = normalizeOrderDTO(created);
  return res.status(201).json({ status: "success", data: dto });
});

// Mettre à jour une commande (données de base, pas le statut)
exports.updateOrder = catchAsync(async (req, res, next) => {
  const patch = { ...req.body };
  if (patch.total !== undefined) {
    patch.totalAmount = Number(patch.total) || 0;
  }
  if (patch.items !== undefined && !Array.isArray(patch.items)) {
    patch.itemsCount = Number(patch.items) || 0;
  }
  // Résoudre le client si fourni sous forme de string (email) pour éviter CastError
  if (patch.customer !== undefined) {
    try {
      const { Types } = require("mongoose");
      if (Types.ObjectId.isValid(patch.customer)) {
        // OK, on garde tel quel
      } else if (typeof patch.customer === "string") {
        const val = patch.customer.trim();
        if (val.includes("@")) {
          const u = await User.findOne({ email: val }).select("_id").lean();
          if (u?._id) patch.customer = u._id;
          else delete patch.customer;
        } else {
          // Optionnel: tenter par nom plus tard; pour l'instant, ignorer pour éviter CastError
          delete patch.customer;
        }
      } else {
        delete patch.customer;
      }
    } catch (e) {
      delete patch.customer;
    }
  }
  // Si items détaillés fournis, recalculer unité/total par ligne et totaux
  if (
    Array.isArray(patch.items) &&
    patch.items.length > 0 &&
    typeof patch.items[0] === "object"
  ) {
    const prodIds = patch.items.map((it) => it.product).filter(Boolean);
    const existing = await Product.find({ _id: { $in: prodIds } })
      .select("_id basePrice")
      .lean();
    const lookup = new Map(
      existing.map((p) => [String(p._id), Number(p.basePrice || 0)])
    );
    const normalizedItems = patch.items.map((it) => {
      const q = Math.max(Number(it.quantity) || 1, 1);
      const unit = (() => {
        const up = Number(it.unitPrice);
        return !isNaN(up) && up >= 0 ? up : lookup.get(String(it.product)) || 0;
      })();
      const tp = Math.round(unit * q * 100) / 100;
      return {
        product: it.product,
        quantity: q,
        unitPrice: unit,
        totalPrice: tp,
      };
    });
    patch.items = normalizedItems;
    const subtotal = normalizedItems.reduce(
      (s, it) => s + (Number(it.totalPrice) || 0),
      0
    );
    if (patch.tax == null) patch.tax = 0;
    if (patch.shippingCost == null) patch.shippingCost = 0;
    if (patch.totalAmount == null || patch.total == null)
      patch.totalAmount =
        subtotal + Number(patch.tax) + Number(patch.shippingCost);
  }

  const order = await Order.findByIdAndUpdate(req.params.id, patch, {
    new: true,
    runValidators: true,
  });
  if (!order) return next(new AppError("Commande non trouvée", 404));
  const dto = normalizeOrderDTO(order);
  return res.status(200).json({ status: "success", data: dto });
});

// Supprimer une commande
exports.deleteOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findByIdAndDelete(req.params.id);
  if (!order) return next(new AppError("Commande non trouvée", 404));
  res.status(204).json({ status: "success", data: null });
});

// Obtenir une commande spécifique
exports.getOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate("customer", "name email phone address")
    .populate("items.product", "name images category seller")
    .populate("cancelledBy", "name email");

  if (!order) {
    return next(new AppError("Commande non trouvée", 404));
  }

  res.status(200).json({
    status: "success",
    data: {
      order,
    },
  });
});

// Mettre à jour le statut d'une commande
exports.updateOrderStatus = catchAsync(async (req, res, next) => {
  const { status, notes } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    return next(new AppError("Commande non trouvée", 404));
  }

  await order.updateStatus(status, req.user.id);

  if (notes) {
    order.notes = notes;
    await order.save();
  }

  res.status(200).json({
    status: "success",
    data: {
      order,
    },
  });
});

// Annuler une commande
exports.cancelOrder = catchAsync(async (req, res, next) => {
  const { reason } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    return next(new AppError("Commande non trouvée", 404));
  }

  if (order.status === "delivered") {
    return next(
      new AppError("Impossible d'annuler une commande déjà livrée", 400)
    );
  }

  await order.cancel(req.user.id, reason);

  res.status(200).json({
    status: "success",
    data: {
      order,
    },
  });
});

/**
 * GESTION DES FERMES
 */

// Obtenir toutes les fermes
exports.getAllFarms = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(Farm.find(), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const farms = await features.query.populate("owner", "name email phone");
  const total = await Farm.countDocuments();

  res.status(200).json({
    status: "success",
    results: farms.length,
    total,
    data: {
      farms,
    },
  });
});

// Approuver/Rejeter une ferme
exports.moderateFarm = catchAsync(async (req, res, next) => {
  const { isVerified, reason } = req.body;

  const farm = await Farm.findById(req.params.id);

  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  farm.isVerified = isVerified;
  if (reason) farm.verificationNotes = reason;
  farm.verifiedBy = req.user.id;
  farm.verifiedAt = new Date();

  await farm.save();

  res.status(200).json({
    status: "success",
    data: {
      farm,
    },
  });
});

/**
 * GESTION DES AVIS
 */

// Obtenir tous les avis
exports.getAllReviews = catchAsync(async (req, res, next) => {
  // Parsing des filtres avec valeurs par défaut sûres
  const {
    q = "",
    rating,
    status,
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
  } = req.query || {};

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  // Construction du filtre Mongo
  const filter = {};
  if (q) {
    const rex = { $regex: String(q), $options: "i" };
    // Adapter aux champs disponibles du modèle Review
    filter.$or = [{ comment: rex }, { customer: rex }, { product: rex }];
  }
  if (
    rating !== undefined &&
    rating !== null &&
    rating !== "" &&
    rating !== "all"
  ) {
    const r = Number(rating);
    if (!Number.isNaN(r)) filter.rating = r;
  }
  if (status && status !== "all") {
    filter.status = String(status);
  }

  const sortSpec = {
    [String(sort)]: String(order).toLowerCase() === "asc" ? 1 : -1,
  };

  const total = await Review.countDocuments(filter);
  const items = await Review.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("author", "prenom nom name email")
    .populate({ path: "target", select: "name title" })
    .lean();

  // Normalisation DTO pour le frontend
  const data = (items || []).map((r) => {
    const author = r.author || {};
    const name =
      author.name ||
      [author.prenom, author.nom].filter(Boolean).join(" ").trim() ||
      author.email ||
      "";
    const tgt = r.target || {};
    const productName = tgt.name || tgt.title || "";
    return {
      id: r._id?.toString?.() || String(r.id || r._id),
      customer: name,
      product: productName,
      rating: Number(r.rating) || 0,
      comment: r.comment || "",
      date: r.createdAt || r.date || null,
      status: r.status || "pending",
      orderId:
        (r.metadata && (r.metadata.orderId || r.metadata.get?.("orderId"))) ||
        r.orderId ||
        "",
    };
  });

  res.status(200).json({
    status: "success",
    data,
    meta: {
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      limit: limitNum,
    },
  });
});

// Créer un avis
exports.createReview = catchAsync(async (req, res, next) => {
  // Le frontend admin peut envoyer des champs simplifiés: { customer, product, rating, comment, orderId }
  // Le schéma Review attend: { target, targetModel, author, rating, title, comment, photos }
  const body = req.body || {};

  // Déterminer la cible (target)
  // On accepte productId, product, target comme identifiant; par défaut targetModel='Product'
  let target = body.target || body.productId || body.product || null;
  const targetModel = body.targetModel || "Product";

  // Auteur: utiliser l'admin connecté si disponible
  const author = req.user?.id;

  // Champs requis et normalisation
  const rating = Number(body.rating) || 1;
  const title =
    body.title ||
    (body.product ? `Avis sur ${String(body.product).slice(0, 50)}` : "Avis");
  const comment = body.comment || "";
  const photos = Array.isArray(body.photos) ? body.photos : [];

  // Résolution du target si ce n'est pas un ObjectId valide et que product (nom) a été fourni
  if (!target) {
    return next(
      new AppError("La cible de l'avis (target/product) est requise", 400)
    );
  }
  const { Types } = require("mongoose");
  if (target && !Types.ObjectId.isValid(target)) {
    try {
      const prod = await Product.findOne({
        $or: [
          { name: new RegExp(`^${String(target)}$`, "i") },
          {
            slug: String(target)
              .toLowerCase()
              .replace(/[^\w\s-]/g, "")
              .replace(/\s+/g, "-")
              .replace(/--+/g, "-")
              .replace(/^-+|-+$/g, ""),
          },
        ],
      }).select("_id");
      if (prod?._id) {
        target = prod._id.toString();
      } else {
        return next(
          new AppError(
            "Produit non trouvé pour lier l'avis. Fournissez un ID produit valide.",
            400
          )
        );
      }
    } catch (e) {
      return next(
        new AppError("Erreur lors de la résolution du produit pour l'avis", 400)
      );
    }
  }
  if (!author) {
    return next(new AppError("Utilisateur non authentifié", 401));
  }

  // Construire le payload conforme au schéma Review
  const payload = {
    target,
    targetModel,
    author,
    rating,
    title,
    comment,
    photos,
    status: body.status || "pending",
    // Metadonnées libres pour conserver des infos du formulaire admin
    metadata: new Map(
      Object.entries({
        orderId: body.orderId || "",
        customer: body.customer || "",
      })
    ),
  };

  const review = await Review.create(payload);
  res.status(201).json({ status: "success", data: { review } });
});

// Mettre à jour un avis
exports.updateReview = catchAsync(async (req, res, next) => {
  const review = await Review.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!review) return next(new AppError("Avis non trouvé", 404));
  res.status(200).json({ status: "success", data: { review } });
});

// Supprimer un avis
exports.deleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) return next(new AppError("Avis non trouvé", 404));
  res.status(204).json({ status: "success", data: null });
});

// Modérer un avis
exports.moderateReview = catchAsync(async (req, res, next) => {
  const { status, reason } = req.body;

  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError("Avis non trouvé", 404));
  }

  review.status = status;
  if (reason) review.moderationReason = reason;
  review.moderatedBy = req.user.id;
  review.moderatedAt = new Date();

  await review.save();

  res.status(200).json({
    status: "success",
    data: {
      review,
    },
  });
});

/**
 * GESTION DES CONVERSATIONS ET MESSAGES
 */

// Obtenir toutes les conversations
exports.getAllConversations = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(Conversation.find(), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const conversations = await features.query
    .populate("participants.user", "name email avatar")
    .populate("lastMessage");

  const total = await Conversation.countDocuments();

  res.status(200).json({
    status: "success",
    results: conversations.length,
    total,
    data: {
      conversations,
    },
  });
});

// Fermer une conversation
exports.closeConversation = catchAsync(async (req, res, next) => {
  const conversation = await Conversation.findById(req.params.id);

  if (!conversation) {
    return next(new AppError("Conversation non trouvée", 404));
  }

  conversation.status = "closed";
  conversation.closedBy = req.user.id;
  conversation.closedAt = new Date();

  await conversation.save();

  res.status(200).json({
    status: "success",
    data: {
      conversation,
    },
  });
});

/**
 * GESTION DES DEVIS ET PROJETS
 */

// Obtenir tous les devis
exports.getAllQuotes = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(Quote.find(), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const quotes = await features.query
    .populate("client", "name email phone")
    .populate("assignedTo", "name email");

  const total = await Quote.countDocuments();

  res.status(200).json({
    status: "success",
    results: quotes.length,
    total,
    data: {
      quotes,
    },
  });
});

// Assigner un devis à un commercial
exports.assignQuote = catchAsync(async (req, res, next) => {
  const { assignedTo } = req.body;

  const quote = await Quote.findById(req.params.id);

  if (!quote) {
    return next(new AppError("Devis non trouvé", 404));
  }

  quote.assignedTo = assignedTo;
  quote.status = "in_review";
  await quote.save();

  res.status(200).json({
    status: "success",
    data: {
      quote,
    },
  });
});

/**
 * RAPPORTS ET ANALYTICS
 */

// Rapport des ventes
exports.getSalesReport = catchAsync(async (req, res, next) => {
  const { startDate, endDate, groupBy = "day", includeUnpaid } = req.query;

  const matchStage = {};
  if (startDate) matchStage.createdAt = { $gte: new Date(startDate) };
  if (endDate) {
    matchStage.createdAt = { ...matchStage.createdAt, $lte: new Date(endDate) };
  }
  // Par défaut, ne compter que les commandes payées; possibilité d'inclure les non payées
  const paymentFilter =
    String(includeUnpaid).toLowerCase() === "true"
      ? {}
      : { paymentStatus: "paid" };

  let bucketExpr;
  switch (groupBy) {
    case "day":
      bucketExpr = {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
        day: { $dayOfMonth: "$createdAt" },
      };
      break;
    case "month":
      bucketExpr = {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
      };
      break;
    case "year":
      bucketExpr = { year: { $year: "$createdAt" } };
      break;
    default:
      bucketExpr = null;
  }

  // Calcul du revenu par commande en additionnant les items
  const pipeline = [
    { $match: { ...matchStage, ...paymentFilter } },
    { $unwind: "$items" },
    {
      $addFields: {
        _itemRevenue: {
          $cond: [
            { $gt: [{ $ifNull: ["$items.totalPrice", null] }, null] },
            { $ifNull: ["$items.totalPrice", 0] },
            {
              $multiply: [
                { $ifNull: ["$items.unitPrice", 0] },
                { $ifNull: ["$items.quantity", 0] },
              ],
            },
          ],
        },
      },
    },
    {
      $group: {
        _id: "$_id",
        createdAt: { $first: "$createdAt" },
        orderRevenue: { $sum: "$_itemRevenue" },
      },
    },
  ];

  if (bucketExpr) {
    pipeline.push(
      {
        $group: {
          _id: bucketExpr,
          totalRevenue: { $sum: "$orderRevenue" },
          totalOrders: { $sum: 1 },
          averageOrderValue: { $avg: "$orderRevenue" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } }
    );
  } else {
    pipeline.push({
      $group: {
        _id: null,
        totalRevenue: { $sum: "$orderRevenue" },
        totalOrders: { $sum: 1 },
        averageOrderValue: { $avg: "$orderRevenue" },
      },
    });
  }

  const salesData = await Order.aggregate(pipeline);

  // Totaux globaux
  const totals = Array.isArray(salesData)
    ? salesData.reduce(
        (acc, it) => {
          acc.totalRevenue += Number(it.totalRevenue) || 0;
          acc.totalOrders += Number(it.totalOrders) || 0;
          return acc;
        },
        { totalRevenue: 0, totalOrders: 0 }
      )
    : { totalRevenue: 0, totalOrders: 0 };
  const averageOrderValue =
    totals.totalOrders > 0
      ? Math.round(totals.totalRevenue / totals.totalOrders)
      : 0;

  res.status(200).json({
    status: "success",
    data: {
      salesData,
      totalRevenue: totals.totalRevenue,
      totalOrders: totals.totalOrders,
      averageOrderValue,
    },
  });
});

// Rapport des utilisateurs
exports.getUsersReport = catchAsync(async (req, res, next) => {
  const { startDate, endDate } = req.query;

  const matchStage = {};
  if (startDate) matchStage.createdAt = { $gte: new Date(startDate) };
  if (endDate) {
    matchStage.createdAt = { ...matchStage.createdAt, $lte: new Date(endDate) };
  }

  const [usersByRole, usersByRegion, userGrowth] = await Promise.all([
    User.aggregate([
      { $match: matchStage },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]),
    User.aggregate([
      { $match: matchStage },
      { $group: { _id: "$address.region", count: { $sum: 1 } } },
    ]),
    User.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          newUsers: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]),
  ]);

  res.status(200).json({
    status: "success",
    data: {
      usersByRole,
      usersByRegion,
      userGrowth,
    },
  });
});

/**
 * NOTIFICATIONS SYSTÈME
 */

// Envoyer une notification (diffusion)
exports.sendBroadcastNotification = catchAsync(async (req, res, next) => {
  const { id, title, message, type = "info", targetRole } = req.body || {};

  // Mapper cibles UI → rôles DB
  const mapTargetToQuery = (target) => {
    switch (String(target || "").toLowerCase()) {
      case "admins":
        return { role: "admin" };
      case "clients":
        return { role: "client" };
      case "farmers":
        return { role: "client" }; // approximatif en l'absence d'un rôle dédié
      case "all":
      default:
        return {}; // tous
    }
  };

  // 1) Si un id est fourni, on diffuse une notification existante
  if (id) {
    const notif = await Notification.findById(id);
    if (!notif) return next(new AppError("Notification non trouvée", 404));
    const target = notif.data?.target || "all";
    const users = await User.find(mapTargetToQuery(target)).select("_id");

    // Emission live à chaque utilisateur connecté (Socket.IO)
    try {
      const { getSocketIO } = require("../services/notificationService");
      const io = getSocketIO && getSocketIO();
      if (io) {
        users.forEach((u) => {
          io.to(`user_${u._id}`).emit("notification", {
            title: notif.title,
            message: notif.message,
            type: notif.type,
            data: notif.data || {},
          });
        });
      }
    } catch (e) {
      // non-bloquant
    }

    // Mettre à jour le statut et le nb destinataires
    const data = Object.assign({}, notif.data || {}, {
      status: "sent",
      recipients: users.length,
    });
    notif.data = data;
    await notif.save();

    return res.status(200).json({
      status: "success",
      message: `Notification envoyée à ${users.length} utilisateurs`,
      data: {
        id: notif._id.toString(),
        recipientCount: users.length,
        status: "sent",
      },
    });
  }

  // 2) Sinon, diffusion ad hoc avec titre/message passés dans le body
  try {
    const {
      sendBroadcastNotification: svcBroadcast,
    } = require("../services/notificationService");
    const result = await svcBroadcast({
      title,
      message,
      type,
      targetRole,
      data: { target: targetRole || "all", status: "sent" },
    });
    return res.status(200).json({
      status: "success",
      message: `Notification envoyée à ${result.recipientCount} utilisateurs`,
      data: {
        recipientCount: result.recipientCount,
        created: result.notificationsCreated,
        status: "sent",
      },
    });
  } catch (e) {
    return next(e);
  }
});

// Lister les notifications (admin) avec DTO aligné UI
exports.getAllNotifications = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 20,
    q = "",
    type = "all",
    status = "all",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);
  const filter = {};
  if (type !== "all") filter.type = type;
  if (q)
    filter.$or = [
      { title: { $regex: q, $options: "i" } },
      { message: { $regex: q, $options: "i" } },
    ];
  if (status !== "all") filter["data.status"] = status;

  const [items, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Notification.countDocuments(filter),
  ]);

  const data = (items || []).map((n) => ({
    id: n._id.toString(),
    title: n.title,
    message: n.message,
    type: n.type || "general",
    target: n.data?.target || "all",
    recipients: Number(n.data?.recipients) || (n.recipient ? 1 : 0),
    status: n.data?.status || "draft",
    date: n.createdAt,
    isRead: !!n.isRead,
  }));

  res
    .status(200)
    .json({
      status: "success",
      data,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
      },
    });
});

/**
 * DOCUMENTATION (fichiers)
 */
exports.getAllDocs = catchAsync(async (req, res, next) => {
  const { q = "", type = "all", page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  // Répertoire(s) autorisés pour la documentation
  const docsDirs = [
    path.resolve(__dirname, "..", "docs"), // backend/docs/
  ];
  const allowedExts = new Set([".md", ".pdf", ".docx", ".txt"]);

  let items = [];
  for (const dir of docsDirs) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (e) {
      continue; // répertoire absent
    }
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      const ext = path.extname(ent.name).toLowerCase();
      if (!allowedExts.has(ext)) continue;
      const full = path.join(dir, ent.name);
      const stat = fs.statSync(full);
      const id = Buffer.from(full).toString("base64");
      items.push({
        id,
        name: ent.name,
        type: ext.replace(".", ""),
        size: stat.size,
        modifiedAt: stat.mtime,
        url: `/api/v1/admin/docs/file/${encodeURIComponent(id)}`,
      });
    }
  }

  // Filtre texte et type
  const search = String(q || "")
    .trim()
    .toLowerCase();
  if (search) {
    items = items.filter((it) =>
      String(it.name || "")
        .toLowerCase()
        .includes(search)
    );
  }
  if (type && type !== "all") {
    items = items.filter(
      (it) => String(it.type).toLowerCase() === String(type).toLowerCase()
    );
  }

  // Tri par date modifiée desc
  items.sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));

  const total = items.length;
  const start = (pageNum - 1) * limitNum;
  const end = start + limitNum;
  const pageItems = items.slice(start, end);

  res
    .status(200)
    .json({
      status: "success",
      data: pageItems,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
      },
    });
});

exports.getDocFile = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  if (!id) return next(new AppError("Identifiant de document manquant", 400));
  const full = Buffer.from(id, "base64").toString("utf8");

  // Sécurité: s'assurer que le chemin reste dans le répertoire docs autorisé
  const baseDir = path.resolve(__dirname, "..", "docs");
  const resolved = path.resolve(full);
  if (!resolved.startsWith(baseDir)) {
    return next(new AppError("Accès non autorisé au fichier", 403));
  }
  if (!fs.existsSync(resolved))
    return next(new AppError("Fichier introuvable", 404));

  const filename = path.basename(resolved);
  const ext = path.extname(filename).toLowerCase();
  const mimeMap = {
    ".md": "text/markdown; charset=utf-8",
    ".pdf": "application/pdf",
    ".docx":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain; charset=utf-8",
  };
  res.setHeader("Content-Type", mimeMap[ext] || "application/octet-stream");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
  const stream = fs.createReadStream(resolved);
  stream.pipe(res);
});

// Créer/charger un document (payload base64)
exports.createDoc = catchAsync(async (req, res, next) => {
  const { name, contentBase64 } = req.body || {};
  if (!name || !contentBase64)
    return next(new AppError("Nom de fichier et contenu requis", 400));
  const allowedExts = new Set([".md", ".pdf", ".docx", ".txt"]);
  const ext = path.extname(String(name)).toLowerCase();
  if (!allowedExts.has(ext))
    return next(new AppError("Extension de fichier non autorisée", 400));
  const baseDir = path.resolve(__dirname, "..", "docs");
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
  const safeName = String(name).replace(/[\\\/<>:"|?*]+/g, "_");
  const full = path.join(baseDir, safeName);
  const data = contentBase64.includes(",")
    ? contentBase64.split(",")[1]
    : contentBase64;
  try {
    fs.writeFileSync(full, Buffer.from(data, "base64"));
  } catch (e) {
    return next(new AppError("Échec de l'écriture du fichier", 500));
  }
  return res.status(201).json({ status: "success" });
});

// Supprimer un document
exports.deleteDoc = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  if (!id) return next(new AppError("Identifiant de document manquant", 400));
  const full = Buffer.from(id, "base64").toString("utf8");
  const baseDir = path.resolve(__dirname, "..", "docs");
  const resolved = path.resolve(full);
  if (!resolved.startsWith(baseDir))
    return next(new AppError("Accès non autorisé au fichier", 403));
  if (!fs.existsSync(resolved))
    return next(new AppError("Fichier introuvable", 404));
  try {
    fs.unlinkSync(resolved);
  } catch (e) {
    return next(new AppError("Impossible de supprimer le fichier", 500));
  }
  return res.status(204).json({ status: "success", data: null });
});

// Créer une notification (admin UI payload → Notification schema)
exports.createNotification = catchAsync(async (req, res, next) => {
  const body = req.body || {};
  const recipient = body.recipient || req.user?.id; // fallback: créer pour l'admin courant
  if (!recipient) return next(new AppError("Destinataire requis", 400));

  const payload = {
    recipient,
    type: String(body.type || "info"),
    title: String(body.title || "Notification"),
    message: String(body.message || ""),
    data: {
      target: body.target || "all",
      status: body.status || "draft",
    },
    isRead: false,
  };

  const notif = await Notification.create(payload);
  // Émission live au créateur (admin courant)
  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: notif.title,
        message: notif.message,
        type: notif.type,
        data: notif.data || {},
      });
    }
  } catch (e) {
    /* non-bloquant */
  }
  res.status(201).json({ status: "success", data: notif });
});

// Mettre à jour une notification (mapper status/target dans data)
exports.updateNotification = catchAsync(async (req, res, next) => {
  const body = req.body || {};
  const patch = {};
  if (typeof body.title !== "undefined") patch.title = body.title;
  if (typeof body.message !== "undefined") patch.message = body.message;
  if (typeof body.type !== "undefined") patch.type = body.type;
  // Champs dans data
  if (typeof body.status !== "undefined") patch["data.status"] = body.status;
  if (typeof body.target !== "undefined") patch["data.target"] = body.target;
  // Optionnel: ne pas écraser data existant si vide
  const notif = await Notification.findByIdAndUpdate(
    req.params.id,
    { $set: patch },
    { new: true, runValidators: true }
  );
  if (!notif) return next(new AppError("Notification non trouvée", 404));
  // Émission live au créateur (admin courant)
  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: notif.title,
        message: "Notification mise à jour",
        type: notif.type,
        data: notif.data || {},
      });
    }
  } catch (e) {
    /* non-bloquant */
  }
  res.status(200).json({
    status: "success",
    data: {
      id: notif._id.toString(),
      title: notif.title,
      message: notif.message,
      type: notif.type,
      target: notif.data?.target || "all",
      status: notif.data?.status || "draft",
      recipients: Number(notif.data?.recipients) || (notif.recipient ? 1 : 0),
      date: notif.createdAt,
    },
  });
});

// Supprimer une notification
exports.deleteNotification = catchAsync(async (req, res, next) => {
  const notif = await Notification.findByIdAndDelete(req.params.id);
  if (!notif) return next(new AppError("Notification non trouvée", 404));
  // Émission live au créateur (admin courant)
  try {
    const { getSocketIO } = require("../services/notificationService");
    const io = getSocketIO && getSocketIO();
    if (io && req.user?.id) {
      io.to(`user_${req.user.id}`).emit("notification", {
        title: notif.title,
        message: "Notification supprimée",
        type: notif.type,
        data: notif.data || {},
      });
    }
  } catch (e) {
    /* non-bloquant */
  }
  res.status(204).json({ status: "success", data: null });
});

// Mettre à jour le statut (lu/non lu) d'une notification
exports.updateNotificationStatus = catchAsync(async (req, res, next) => {
  const { status } = req.body; // 'read' | 'unread' | 'draft' | 'scheduled' | 'sent' | 'failed'
  const notif = await Notification.findById(req.params.id);
  if (!notif) return next(new AppError("Notification non trouvée", 404));

  const workflowStatuses = new Set(["draft", "scheduled", "sent", "failed"]);
  if (status === "read") {
    await notif.markAsRead();
  } else if (status === "unread") {
    notif.isRead = false;
    notif.readAt = null;
    await notif.save();
  } else if (workflowStatuses.has(String(status))) {
    const data = Object.assign({}, notif.data || {}, { status });
    notif.data = data;
    await notif.save();
  }

  res.status(200).json({
    status: "success",
    data: {
      id: notif._id.toString(),
      title: notif.title,
      message: notif.message,
      type: notif.type,
      target: notif.data?.target || "all",
      status: notif.data?.status || "draft",
      recipients: Number(notif.data?.recipients) || (notif.recipient ? 1 : 0),
      date: notif.createdAt,
    },
  });
});

/**
 * CONFIGURATION SYSTÈME
 */

// Obtenir la configuration système
exports.getSystemConfig = catchAsync(async (req, res, next) => {
  // Ici vous pouvez récupérer la configuration depuis une collection dédiée
  const config = {
    siteName: "GuinéeAvicole",
    currency: "GNF",
    taxRate: 0.18,
    shippingRates: {
      conakry: 25000,
      regions: 50000,
    },
    maintenanceMode: false,
    registrationEnabled: true,
  };

  res.status(200).json({
    status: "success",
    data: {
      config,
    },
  });
});

// Mettre à jour le statut d'un contact de ferme
exports.updateFarmContactStatus = catchAsync(async (req, res, next) => {
  const { ticketId } = req.params;
  const { status } = req.body;
  const fc = await FarmContact.findOneAndUpdate(
    { ticketId },
    { status },
    { new: true }
  );
  if (!fc) return next(new AppError("Ticket non trouvé", 404));
  res.status(200).json({
    status: "success",
    data: {
      id: fc._id.toString(),
      ticketId: fc.ticketId,
      farmId: fc.farmId || null,
      farmName: fc.farmName,
      name: fc.name,
      email: fc.email,
      message: fc.message,
      status: fc.status,
      receivedAt: fc.receivedAt,
      createdAt: fc.createdAt,
      updatedAt: fc.updatedAt,
    },
  });
});

// Export CSV des contacts de fermes
exports.exportFarmContactsCsv = catchAsync(async (req, res, next) => {
  const items = await FarmContact.find({}).lean();
  const header = [
    "ticketId",
    "farmId",
    "farmName",
    "name",
    "email",
    "message",
    "status",
    "receivedAt",
    "createdAt",
  ];
  const rows = items.map((i) =>
    [
      i.ticketId,
      i.farmId || "",
      String(i.farmName || "")
        .replaceAll("\n", " ")
        .replaceAll(";", ","),
      String(i.name || "")
        .replaceAll("\n", " ")
        .replaceAll(";", ","),
      i.email || "",
      String(i.message || "")
        .replaceAll("\n", " ")
        .replaceAll(";", ","),
      i.status || "",
      i.receivedAt ? new Date(i.receivedAt).toISOString() : "",
      i.createdAt ? new Date(i.createdAt).toISOString() : "",
    ].join(";")
  );
  const csv = [header.join(";"), ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="farm-contacts.csv"'
  );
  res.status(200).send(csv);
});

/**
 * Stockage en mémoire pour certaines entités (pour tests rapides)
 */
function ensureMemory(req) {
  const store = req.app.locals;
  return store;
}

/**
 * LIVRAISONS (in-memory)
 */
exports.getAllDeliveries = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);
  const filter = {};
  if (status !== "all") filter.status = status;
  if (q) {
    const rex = { $regex: String(q), $options: "i" };
    filter.$or = [
      { customer: rex },
      { address: rex },
      { driver: rex },
      { orderId: rex },
    ];
  }
  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Delivery.countDocuments(filter);
  const items = await Delivery.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();
  res
    .status(200)
    .json({
      status: "success",
      data: items.map((d) => ({ id: d._id.toString(), ...d })),
      meta: {
        total,
        page: pageNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
        limit: limitNum,
      },
    });
});

exports.createDelivery = catchAsync(async (req, res, next) => {
  const created = await Delivery.create({
    orderId: req.body.orderId,
    customer: req.body.customer,
    address: req.body.address,
    driver: req.body.driver,
    phone: req.body.phone,
    notes: req.body.notes || "",
    items: req.body.items || 0,
    status: req.body.status || "pending",
    estimatedTime: req.body.estimatedTime || "",
  });
  const dto = { id: created._id.toString(), ...created.toObject() };
  res.status(201).json({ status: "success", data: dto });
});

exports.updateDelivery = catchAsync(async (req, res, next) => {
  const updated = await Delivery.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).lean();
  if (!updated) return next(new AppError("Livraison non trouvée", 404));
  res
    .status(200)
    .json({
      status: "success",
      data: { id: updated._id.toString(), ...updated },
    });
});

exports.deleteDelivery = catchAsync(async (req, res, next) => {
  const deleted = await Delivery.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError("Livraison non trouvée", 404));
  res.status(204).json({ status: "success", data: null });
});

exports.updateDeliveryStatus = catchAsync(async (req, res, next) => {
  const updated = await Delivery.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  ).lean();
  if (!updated) return next(new AppError("Livraison non trouvée", 404));
  res
    .status(200)
    .json({
      status: "success",
      data: { id: updated._id.toString(), ...updated },
    });
});

/**
 * ANIMAUX (in-memory)
 */
exports.getAllAnimals = catchAsync(async (req, res, next) => {
  const {
    q = "",
    page = 1,
    limit = 50,
    sort = "createdAt",
    order = "desc",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 50, 1);
  const filter = {};
  if (q) {
    const rex = { $regex: String(q), $options: "i" };
    filter.$or = [{ breed: rex }, { farm: rex }, { type: rex }];
  }
  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Animal.countDocuments(filter);
  const items = await Animal.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();
  const data = items.map((a) => ({
    id: a._id.toString(),
    type: a.type || "Poule",
    breed: a.breed || "",
    age: Number(a.age) || 0,
    weight: Number(a.weight) || 0,
    quantity: Number(a.quantity) || 0,
    farm: a.farm || "",
    health: a.health || "Bonne",
    vaccinated: !!a.vaccinated,
    vaccination: !!a.vaccinated ? "À jour" : "Non vacciné",
  }));
  res
    .status(200)
    .json({
      status: "success",
      data,
      meta: {
        total,
        page: pageNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
        limit: limitNum,
      },
    });
});

exports.createAnimal = catchAsync(async (req, res, next) => {
  const vaccinated = !!req.body.vaccinated;
  const created = await Animal.create({
    type: req.body.type,
    breed: req.body.breed,
    age: Number(req.body.age) || 0,
    weight: Number(req.body.weight) || 0,
    quantity: Number(req.body.quantity || 0),
    farm: req.body.farm,
    health: req.body.health || "Bonne",
    vaccinated,
    vaccination: vaccinated ? "À jour" : "Non",
  });
  const dto = {
    id: created._id.toString(),
    type: created.type || "Poule",
    breed: created.breed || "",
    age: Number(created.age) || 0,
    weight: Number(created.weight) || 0,
    quantity: Number(created.quantity) || 0,
    farm: created.farm || "",
    health: created.health || "Bonne",
    vaccinated: !!created.vaccinated,
    vaccination: !!created.vaccinated ? "À jour" : "Non vacciné",
  };
  res.status(201).json({ status: "success", data: dto });
});

exports.updateAnimal = catchAsync(async (req, res, next) => {
  const patch = { ...req.body };
  if ("age" in patch) patch.age = Number(patch.age);
  if ("weight" in patch) patch.weight = Number(patch.weight);
  if ("quantity" in patch) patch.quantity = Number(patch.quantity);
  if ("vaccinated" in patch) patch.vaccinated = !!patch.vaccinated;
  const updated = await Animal.findByIdAndUpdate(req.params.id, patch, {
    new: true,
    runValidators: true,
  })?.lean();
  if (!updated) return next(new AppError("Animal non trouvé", 404));
  const dto = {
    id: updated._id.toString(),
    type: updated.type || "Poule",
    breed: updated.breed || "",
    age: Number(updated.age) || 0,
    weight: Number(updated.weight) || 0,
    quantity: Number(updated.quantity) || 0,
    farm: updated.farm || "",
    health: updated.health || "Bonne",
    vaccinated: !!updated.vaccinated,
    vaccination: !!updated.vaccinated ? "À jour" : "Non vacciné",
  };
  res.status(200).json({ status: "success", data: dto });
});

exports.deleteAnimal = catchAsync(async (req, res, next) => {
  const deleted = await Animal.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError("Animal non trouvé", 404));
  res.status(204).json({ status: "success", data: null });
});

// Helpers: map category display name to Forum enum slug
const categoryNameToSlug = (name) => {
  const map = {
    Général: "general",
    General: "general",
    Technique: "technique",
    Élevage: "technique",
    Elevage: "technique",
    Alimentation: "alimentation",
    Santé: "sante",
    Sante: "sante",
    Équipements: "equipement",
    Equipements: "equipement",
    Vente: "vente",
    Achat: "achat",
    Conseils: "conseils",
  };
  return map[name] || "general";
};
const categorySlugToName = (slug) => {
  const map = {
    general: "Général",
    technique: "Technique",
    sante: "Santé",
    alimentation: "Alimentation",
    equipement: "Équipements",
    vente: "Vente",
    achat: "Achat",
    conseils: "Conseils",
  };
  return map[slug] || slug;
};

// Forums - catégories (Mongo)
exports.getAllForumCategories = catchAsync(async (req, res, next) => {
  const cats = await ForumCategory.find({}).sort({ name: 1 }).lean();
  const data = cats.map((c) => ({ id: c._id.toString(), name: c.name }));
  res.status(200).json({ status: "success", data });
});

exports.createForumCategory = catchAsync(async (req, res, next) => {
  const name = String(req.body.name || "").trim();
  if (!name) return next(new AppError("Nom requis", 400));
  const exists = await ForumCategory.findOne({ name });
  if (exists) return next(new AppError("Catégorie existe déjà", 400));
  const created = await ForumCategory.create({ name });
  res
    .status(201)
    .json({
      status: "success",
      data: { id: created._id.toString(), name: created.name },
    });
});

exports.deleteForumCategory = catchAsync(async (req, res, next) => {
  const deleted = await ForumCategory.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError("Catégorie non trouvée", 404));
  res.status(204).json({ status: "success", data: null });
});

// Forums - sujets (Mongo)
exports.getAllForumTopics = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    category = "all",
    page = 1,
    limit = 20,
    sort = "lastActivity",
    order = "desc",
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);
  const filter = {};
  if (q) {
    const rex = { $regex: String(q), $options: "i" };
    filter.$or = [{ title: rex }, { content: rex }];
  }
  if (category !== "all") filter.category = categoryNameToSlug(category);
  if (status !== "all") {
    if (status === "pinned") filter.isPinned = true;
    if (status === "closed") filter.isClosed = true;
    if (status === "active") {
      filter.isPinned = false;
      filter.isClosed = false;
    }
  }
  const sortSpec =
    sort === "lastActivity"
      ? { updatedAt: String(order).toLowerCase() === "asc" ? 1 : -1 }
      : { createdAt: String(order).toLowerCase() === "asc" ? 1 : -1 };
  const total = await Forum.countDocuments(filter);
  const docs = await Forum.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("author", "name email")
    .lean();
  const data = docs.map((d) => ({
    id: d._id.toString(),
    title: d.title,
    category: categorySlugToName(d.category),
    author: d.author?.name || d.author?.email || "admin",
    content: d.content,
    tags: d.tags || [],
    replies: Array.isArray(d.replies) ? d.replies.length : 0,
    views: d.views || 0,
    status: d.isClosed ? "closed" : d.isPinned ? "pinned" : "active",
    lastActivity: d.updatedAt,
  }));
  res
    .status(200)
    .json({
      status: "success",
      data,
      meta: {
        total,
        page: pageNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
        limit: limitNum,
      },
    });
});

exports.createForumTopic = catchAsync(async (req, res, next) => {
  const payload = {
    title: req.body.title,
    content: req.body.content,
    author: req.user?.id,
    category: categoryNameToSlug(req.body.category || "Général"),
    tags: Array.isArray(req.body.tags) ? req.body.tags : [],
  };
  const created = await Forum.create(payload);
  res.status(201).json({
    status: "success",
    data: {
      id: created._id.toString(),
      title: created.title,
      category: categorySlugToName(created.category),
      author: "admin",
      content: created.content,
      tags: created.tags,
      replies: 0,
      views: created.views || 0,
      status: "active",
      lastActivity: created.updatedAt,
    },
  });
});

exports.updateForumTopic = catchAsync(async (req, res, next) => {
  const patch = { ...req.body };
  if ("category" in patch) patch.category = categoryNameToSlug(patch.category);
  if ("status" in patch) {
    patch.isPinned = patch.status === "pinned";
    patch.isClosed = patch.status === "closed";
    delete patch.status;
  }
  const updated = await Forum.findByIdAndUpdate(req.params.id, patch, {
    new: true,
    runValidators: true,
  }).lean();
  if (!updated) return next(new AppError("Sujet non trouvé", 404));
  res.status(200).json({
    status: "success",
    data: {
      id: updated._id.toString(),
      title: updated.title,
      category: categorySlugToName(updated.category),
      author: "admin",
      content: updated.content,
      tags: updated.tags || [],
      replies: Array.isArray(updated.replies) ? updated.replies.length : 0,
      views: updated.views || 0,
      status: updated.isClosed
        ? "closed"
        : updated.isPinned
        ? "pinned"
        : "active",
      lastActivity: updated.updatedAt,
    },
  });
});

exports.deleteForumTopic = catchAsync(async (req, res, next) => {
  const deleted = await Forum.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError("Sujet non trouvé", 404));
  res.status(204).json({ status: "success", data: null });
});

exports.updateForumTopicStatus = catchAsync(async (req, res, next) => {
  const status = req.body.status;
  const patch = {};
  if (status === "pinned") {
    patch.isPinned = true;
    patch.isClosed = false;
  } else if (status === "closed") {
    patch.isClosed = true;
    patch.isPinned = false;
  } else {
    patch.isClosed = false;
    patch.isPinned = false;
  }
  const updated = await Forum.findByIdAndUpdate(req.params.id, patch, {
    new: true,
  }).lean();
  if (!updated) return next(new AppError("Sujet non trouvé", 404));
  res.status(200).json({
    status: "success",
    data: {
      id: updated._id.toString(),
      title: updated.title,
      category: categorySlugToName(updated.category),
      author: "admin",
      content: updated.content,
      tags: updated.tags || [],
      replies: Array.isArray(updated.replies) ? updated.replies.length : 0,
      views: updated.views || 0,
      status: updated.isClosed
        ? "closed"
        : updated.isPinned
        ? "pinned"
        : "active",
      lastActivity: updated.updatedAt,
    },
  });
});
// Liste des contacts de fermes (réel avec filtres et pagination)
exports.getFarmContacts = catchAsync(async (req, res, next) => {
  const {
    q = "",
    status = "all",
    sort = "createdAt",
    order = "desc",
    page = 1,
    limit = 20,
  } = req.query;
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 20, 1);

  const filter = {};
  const search = String(q || "").trim();
  if (status && status !== "all") filter.status = status;
  if (search) {
    filter.$or = [
      { farmName: { $regex: search, $options: "i" } },
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { message: { $regex: search, $options: "i" } },
    ];
  }

  const sortSpec = { [sort]: String(order).toLowerCase() === "asc" ? 1 : -1 };

  const total = await FarmContact.countDocuments(filter);
  const items = await FarmContact.find(filter)
    .sort(sortSpec)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .lean();

  const contacts = items.map((c) => ({
    id: c._id.toString(),
    farmId: c.farmId || null,
    farmName: c.farmName,
    name: c.name,
    email: c.email,
    message: c.message,
    status: c.status,
    receivedAt: c.receivedAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  res.status(200).json({
    status: "success",
    results: contacts.length,
    total,
    data: {
      contacts,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
      },
    },
  });
});

// Mettre à jour la configuration système
exports.updateSystemConfig = catchAsync(async (req, res, next) => {
  // Ici vous pouvez sauvegarder la configuration dans une collection dédiée
  const config = req.body;

  res.status(200).json({
    status: "success",
    data: {
      config,
    },
  });
});
