'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const { upload, handleUpload } = require('../middleware/upload');
const brandingController = require('../controllers/branding.controller');

/**
 * @route POST /api/branding/logo
 * @desc Upload company/workspace logo to system storage
 * @access Protected (Admin only)
 */
router.post('/logo', 
    protect, 
    requireAdmin, 
    upload.single('file'), 
    handleUpload('logos', { isLogo: true }), 
    brandingController.uploadLogo
);

module.exports = router;
