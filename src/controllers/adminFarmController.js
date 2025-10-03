const Farm = require("../models/Farm");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");

// Récupérer toutes les fermes avec pagination et filtres
exports.getAllFarms = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 10,
    status,
    farmType,
    region,
    owner,
    search,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query;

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

  const sort = {};
  sort[sortBy] = sortOrder === "desc" ? -1 : 1;

  const total = await Farm.countDocuments(filter);
  const farms = await Farm.find(filter)
    .sort(sort)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("owner", "firstName lastName email")
    .populate("managers.user", "firstName lastName email")
    .lean();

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

// Créer une nouvelle ferme
exports.createFarm = catchAsync(async (req, res, next) => {
  const farmData = {
    ...req.body,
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

// Supprimer une ferme
exports.deleteFarm = catchAsync(async (req, res, next) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  await Farm.findByIdAndDelete(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Ferme supprimée avec succès",
  });
});

// Modérer une ferme
exports.moderateFarm = catchAsync(async (req, res, next) => {
  const { status, reason } = req.body;

  const farm = await Farm.findById(req.params.id);
  if (!farm) {
    return next(new AppError("Ferme non trouvée", 404));
  }

  farm.status = status;
  farm.moderationReason = reason;
  farm.updatedBy = req.user._id;
  await farm.save();

  res.status(200).json({
    status: "success",
    data: farm,
  });
});
