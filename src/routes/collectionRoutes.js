const express = require("express");
const {
  getCollections,
  getCollection,
  createCollection,
  updateCollection,
  deleteCollection,
} = require("../controllers/collectionController");
const authController = require("../controllers/authController");

const router = express.Router();

// Public routes
router.get("/", getCollections);
router.get("/:idOrSlug", getCollection);

// Admin-only routes
router.post(
  "/",
  authController.protect,
  authController.restrictTo("admin"),
  createCollection
);
router.put(
  "/:id",
  authController.protect,
  authController.restrictTo("admin"),
  updateCollection
);
router.patch(
  "/:id",
  authController.protect,
  authController.restrictTo("admin"),
  updateCollection
);
router.delete(
  "/:id",
  authController.protect,
  authController.restrictTo("admin"),
  deleteCollection
);

module.exports = router;
