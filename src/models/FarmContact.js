const mongoose = require("mongoose");

const farmContactSchema = new mongoose.Schema(
  {
    farmId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farm",
      required: true,
    },
    farmName: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: [true, "Le nom est requis"],
    },
    email: {
      type: String,
      required: [true, "L'email est requis"],
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Format d'email invalide",
      ],
    },
    message: {
      type: String,
      required: [true, "Le message est requis"],
    },
    status: {
      type: String,
      enum: ["pending", "replied", "closed"],
      default: "pending",
    },
    receivedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const FarmContact = mongoose.model("FarmContact", farmContactSchema);

module.exports = FarmContact;
