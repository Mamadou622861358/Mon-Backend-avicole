const Farm = require("../models/Farm");
const FarmContact = require("../models/FarmContact");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");

// Récupérer toutes les fermes
exports.getFarms = catchAsync(async (req, res, next) => {
  console.log("Requête reçue pour getFarms");
  const {
    page = 1,
    limit = 10,
    status,
    farmType,
    region,
    owner,
    search,
  } = req.query;
  console.log("Paramètres de la requête:", {
    page,
    limit,
    status,
    farmType,
    region,
    owner,
    search,
  });
  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.max(parseInt(limit, 10) || 10, 1);

  const filter = {};
  if (status) filter.status = status;
  if (farmType) filter.farmType = farmType;
  if (region) filter["address.region"] = region;
  if (owner) filter.owner = owner;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
      { "address.city": { $regex: search, $options: "i" } },
      { "address.region": { $regex: search, $options: "i" } },
    ];
  }

  console.log("Filtre de recherche:", filter);
  const total = await Farm.countDocuments(filter);
  console.log("Nombre total de fermes:", total);
  const farms = await Farm.find(filter)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("owner", "firstName lastName email")
    .lean();
  console.log("Fermes trouvées:", farms);

  res.status(200).json({
    status: "success",
    results: farms.length,
    data: {
      farms,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(Math.ceil(total / limitNum), 1),
      },
    },
  });
});

// Récupérer une ferme par son ID
exports.getFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id)
    .populate("owner", "firstName lastName email")
    .populate("managers.user", "firstName lastName email");

  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  res.status(200).json({
    status: "success",
    data: farm,
  });
});

// Créer une nouvelle ferme
exports.createFarm = catchAsync(async (req, res, next) => {
  const farmData = {
    ...req.body,
    owner: req.user._id,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  };

  if (req.files?.images) {
    farmData.images = req.files.images.map((file) => ({
      url: file.path,
      caption: file.originalname,
    }));
  }

  const farm = await Farm.create(farmData);

  res.status(201).json({
    status: "success",
    data: farm,
  });
});

// Mettre à jour une ferme
exports.updateFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  // Vérifier les permissions
  if (!req.user.isAdmin && farm.owner.toString() !== req.user._id.toString()) {
    return next(new AppError("Non autorisé à modifier cette ferme", 403));
  }

  const updateData = {
    ...req.body,
    updatedBy: req.user._id,
  };

  if (req.files?.images) {
    updateData.images = [
      ...(farm.images || []),
      ...req.files.images.map((file) => ({
        url: file.path,
        caption: file.originalname,
      })),
    ];
  }

  const updatedFarm = await Farm.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    status: "success",
    data: updatedFarm,
  });
});

// Supprimer une ferme (soft delete)
exports.deleteFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  // Vérifier les permissions
  if (!req.user.isAdmin && farm.owner.toString() !== req.user._id.toString()) {
    return next(new AppError("Non autorisé à supprimer cette ferme", 403));
  }

  farm.status = "inactif";
  farm.updatedBy = req.user._id;
  await farm.save();

  res.status(200).json({
    status: "success",
    message: "Ferme désactivée avec succès",
  });
});

// Supprimer définitivement une ferme (admin uniquement)
exports.permanentDeleteFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  await Farm.findByIdAndDelete(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Ferme supprimée définitivement avec succès",
  });
});

// Gérer les lots de volailles
exports.managePoultryBatches = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  const { action, batchId, batchData } = req.body;

  switch (action) {
    case "add":
      farm.poultryBatches.push(batchData);
      break;

    case "update":
      const batchToUpdate = farm.poultryBatches.id(batchId);
      if (!batchToUpdate) {
        return next(new AppError("Lot non trouvé", 404));
      }
      Object.assign(batchToUpdate, batchData);
      break;

    case "remove":
      const batchToRemove = farm.poultryBatches.id(batchId);
      if (!batchToRemove) {
        return next(new AppError("Lot non trouvé", 404));
      }
      batchToRemove.remove();
      break;

    default:
      return next(new AppError("Action invalide", 400));
  }

  farm.updatedBy = req.user._id;
  await farm.save();

  res.status(200).json({
    status: "success",
    data: farm,
    message: `Lot ${
      action === "add"
        ? "ajouté"
        : action === "update"
        ? "mis à jour"
        : "supprimé"
    } avec succès`,
  });
});

// Récupérer les statistiques d'une ferme
exports.getFarmStats = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  res.status(200).json({
    status: "success",
    data: farm.stats,
  });
});

// Contacter une ferme
exports.contactFarm = catchAsync(async (req, res, next) => {
  // Vérifier si la ferme existe
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  // Créer le contact
  const contact = await FarmContact.create({
    farmId: farm._id,
    farmName: farm.name,
    name: req.body.name,
    email: req.body.email,
    message: req.body.message,
  });

  res.status(201).json({
    status: "success",
    data: {
      message: "Message envoyé avec succès",
      contact: {
        id: contact._id,
        name: contact.name,
        email: contact.email,
        message: contact.message,
        status: contact.status,
        receivedAt: contact.receivedAt,
      },
    },
  });
});
