'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const empCtrl = require('../controllers/employee.controller');

// GET /api/employee/dashboard
router.get('/dashboard', protect, empCtrl.getDashboardStats);

module.exports = router;
