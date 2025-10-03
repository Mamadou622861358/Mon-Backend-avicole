const mongoose = require("mongoose");

const collectionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Le nom de la collection est requis"],
      trim: true,
      maxlength: [
        100,
        "Le nom de la collection ne peut pas dépasser 100 caractères",
      ],
    },
    slug: {
      type: String,
      required: [true, "Le slug est requis"],
      trim: true,
      lowercase: true,
      unique: true,
      match: [
        /^[a-z0-9-]+$/,
        "Le slug ne peut contenir que des lettres minuscules, des chiffres et des tirets",
      ],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "La description ne peut pas dépasser 1000 caractères"],
    },
    tags: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
  }
);

collectionSchema.index({ slug: 1 }, { unique: true });

module.exports = mongoose.model("Collection", collectionSchema);
