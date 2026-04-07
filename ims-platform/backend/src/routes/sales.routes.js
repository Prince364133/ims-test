'use strict';

const express = require('express');
const router = express.Router();
const salesController = require('../controllers/sales.controller');
const { protect, authorize } = require('../middleware/auth');
const tenantDbMiddleware = require('../middleware/tenant-db');

// All sales routes require tenantDb and auth
router.use(protect);
router.use(tenantDbMiddleware);

// Employees and Admins have access to CRM
router.use(authorize('admin', 'employee'));

// Dashboard & Metrics
router.get('/dashboard', salesController.getDashboardMetrics);
router.get('/metrics', salesController.getDashboardMetrics);
router.get('/recommendations', salesController.getRecommendations);
router.get('/forecasting', salesController.getForecasting);
router.get('/productivity', salesController.getProductivity);

// Leads
router.route('/leads')
    .get(salesController.getLeads)
    .post(salesController.createLead);

router.post('/leads/import', salesController.importLeads);

router.route('/leads/:id')
    .put(salesController.updateLead)
    .delete(salesController.deleteLead);

router.post('/leads/:id/convert', salesController.convertLead);

// Opportunities
router.route('/opportunities')
    .get(salesController.getOpportunities)
    .post(salesController.createOpportunity);

router.route('/opportunities/:id')
    .put(salesController.updateOpportunity)
    .delete(salesController.deleteOpportunity);

router.post('/opportunities/:id/convert', salesController.createProjectFromOpportunity);

// Accounts & Contacts
router.get('/accounts', salesController.getAccounts);
router.get('/contacts', salesController.getContacts);
router.get('/contacts/:id', salesController.getContact);

// Activities
router.route('/activities')
    .get(salesController.getActivities)
    .post(salesController.createActivity);

// Contracts / AI Analysis
router.post('/contracts/analyze', salesController.analyzeContract);

// Quotations
router.route('/quotes')
    .get(salesController.getQuotes)
    .post(salesController.createQuote);

router.route('/quotes/:id')
    .put(salesController.updateQuote)
    .delete(salesController.deleteQuote);

router.get('/quotes/:id/pdf', salesController.generateQuotePDF);
router.post('/quotes/:id/send-email', salesController.sendQuoteEmail);

// Revenue
router.get('/revenue', salesController.getRevenueStats);

// AI Enhancements
router.post('/ai/email-draft', salesController.generateEmailDraft);
router.post('/ai/chat', salesController.salesChatAssistant);

module.exports = router;
