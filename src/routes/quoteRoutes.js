const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authController = require('../controllers/authController');

// Public endpoints for Quote Requests (no mocks)
router.post('/', adminController.createPublicQuote);
router.get('/my', authController.protect, adminController.getMyPublicQuotes);
router.get('/:id', adminController.getPublicQuote);

module.exports = router;
