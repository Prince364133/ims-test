'use strict';
const express = require('express');
const router = express.Router();
const vendorController = require('../controllers/vendor.controller');
const { protect, authorize } = require('../middleware/auth');

// All vendor routes require authentication and admin/finance role
router.use(protect);
router.use(authorize('admin', 'finance'));

// Vendors
router.get('/', vendorController.getVendors);
router.post('/', vendorController.createVendor);
router.put('/:id', vendorController.updateVendor);

// Bills
router.get('/bills', vendorController.getBills);
router.post('/bills', vendorController.createBill);
router.patch('/bills/:id/status', vendorController.updateBillStatus);

// Payouts
router.post('/bills/:billId/payout', vendorController.initiatePayout);

module.exports = router;
