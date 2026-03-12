'use strict';

const express = require('express');
const router = express.Router();
const userPreferenceController = require('../controllers/user-preference.controller');
const { protect } = require('../middleware/auth');

router.get('/', protect, userPreferenceController.getPreferences);
router.post('/favorites/toggle', protect, userPreferenceController.toggleFavorite);
router.post('/recent', protect, userPreferenceController.addRecentItem);

module.exports = router;
