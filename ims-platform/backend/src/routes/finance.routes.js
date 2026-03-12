'use strict';

const express = require('express');
const router = express.Router();
const financeCtrl = require('../controllers/finance.controller');
const { protect, authorize } = require('../middleware/auth');

// Configuration Endpoints (Admin only)
router.get('/config', protect, authorize('admin'), financeCtrl.getConfig);
router.post('/config', protect, authorize('admin'), financeCtrl.updateConfig);

// Invoicing endpoints
router.post('/invoices/:id/payment-link', protect, authorize('admin'), financeCtrl.generateInvoicePaymentLink);
router.get('/invoices/:id/pdf', protect, financeCtrl.downloadInvoicePDF);

// Payout endpoints
router.post('/payouts/salary/:id', protect, authorize('admin', 'hr'), financeCtrl.initiateSalaryPayout);

// Bank Verification endpoints
router.post('/verify-bank', protect, financeCtrl.verifyBankAccount);

// Reminder endpoints
router.post('/trigger-reminders', protect, authorize('admin'), financeCtrl.triggerReminders);

// Dashboard & Ledger (Admin/Manager only)
router.get('/transactions', protect, authorize('admin', 'manager'), financeCtrl.getTransactions);
router.get('/dashboard-stats', protect, authorize('admin', 'manager'), financeCtrl.getDashboardStats);

module.exports = router;
