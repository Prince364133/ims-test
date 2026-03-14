'use strict';

const express = require('express');
const router = express.Router();
const userPreferenceController = require('../controllers/user-preference.controller');
const { protect } = require('../middleware/auth');

router.get('/', protect, userPreferenceController.getPreferences);
router.post('/favorites', protect, userPreferenceController.updateFavorites);
router.post('/recent', protect, userPreferenceController.addRecentItem);
router.post('/toggle-sidebar', protect, userPreferenceController.toggleSidebar);

module.exports = router;
