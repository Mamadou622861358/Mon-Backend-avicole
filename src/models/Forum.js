/**
 * Modèle Forum - Gestion des forums de discussion
 * Permet aux utilisateurs de discuter et partager des informations
 */

const mongoose = require("mongoose");

const forumSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Le titre est requis"],
      trim: true,
      maxlength: [200, "Le titre ne peut pas dépasser 200 caractères"],
    },
    content: {
      type: String,
      required: [true, "Le contenu est requis"],
      trim: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "L'auteur est requis"],
    },
    category: {
      type: String,
      required: [true, "La catégorie est requise"],
      enum: [
        "general",
        "technique",
        "sante",
        "alimentation",
        "equipement",
        "vente",
        "achat",
        "conseils",
      ],
      default: "general",
    },
    tags: [
      {
        type: String,
        trim: true,
        maxlength: 50,
      },
    ],
    likes: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    replies: [
      {
        author: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        content: {
          type: String,
          required: true,
          trim: true,
        },
        likes: [
          {
            user: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "User",
            },
            createdAt: {
              type: Date,
              default: Date.now,
            },
          },
        ],
        createdAt: {
          type: Date,
          default: Date.now,
        },
        updatedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    isPinned: {
      type: Boolean,
      default: false,
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    views: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Index pour améliorer les performances
forumSchema.index({ category: 1, createdAt: -1 });
forumSchema.index({ author: 1, createdAt: -1 });
forumSchema.index({ title: "text", content: "text" });

// Méthodes du modèle
forumSchema.methods.addLike = function (userId) {
  const existingLike = this.likes.find(
    (like) => like.user.toString() === userId.toString()
  );
  if (!existingLike) {
    this.likes.push({ user: userId });
    return this.save();
  }
  return Promise.resolve(this);
};

forumSchema.methods.removeLike = function (userId) {
  this.likes = this.likes.filter(
    (like) => like.user.toString() !== userId.toString()
  );
  return this.save();
};

forumSchema.methods.addReply = function (authorId, content) {
  this.replies.push({
    author: authorId,
    content,
  });
  return this.save();
};

forumSchema.methods.incrementViews = function () {
  this.views += 1;
  return this.save();
};

// Méthodes statiques
forumSchema.statics.findByCategory = function (category) {
  return this.find({ category }).populate("author", "firstName lastName");
};

forumSchema.statics.searchForums = function (query) {
  return this.find(
    { $text: { $search: query } },
    { score: { $meta: "textScore" } }
  )
    .sort({ score: { $meta: "textScore" } })
    .populate("author", "firstName lastName");
};

module.exports = mongoose.model("Forum", forumSchema);
