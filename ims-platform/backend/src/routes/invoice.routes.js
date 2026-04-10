'use strict';
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
// 1. Removed direct model import to enforce tenant isolation
const FraudDetectionService = require('../services/finance/FraudDetectionService');

// GET /api/invoices
router.get('/', protect, async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const { status, clientId, projectId } = req.query;
        const filter = {};

        // Security: Clients should only see their own invoices
        if (req.user.role === 'client') {
            filter.clientId = req.user._id;
        } else if (clientId) {
            filter.clientId = clientId;
        }

        if (projectId) filter.projectId = projectId;
        if (status) filter.status = status;

        const invoices = await Invoice.find(filter)
            .populate('clientId', 'name email company')
            .populate('createdBy', 'name')
            .sort({ issueDate: -1 }).lean();

        const totalRevenue = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.totalAmount || 0), 0);
        res.json({ invoices, totalRevenue });
    } catch (err) { next(err); }
});

// GET /api/invoices/:id
router.get('/:id', protect, async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const invoice = await Invoice.findById(req.params.id)
            .populate('clientId', 'name email company phone address')
            .populate('createdBy', 'name').lean();

        if (!invoice) return res.status(404).json({ error: 'Not found' });

        // Security: Client can only view their own invoice
        if (req.user.role === 'client' && invoice.clientId?._id?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Permission denied' });
        }

        res.json({ invoice });
    } catch (err) { next(err); }
});

// POST /api/invoices
router.post('/', protect, async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const { lineItems = [], taxPercent = 0, discount = 0, issueDate = new Date(), ...rest } = req.body;

        // Calculate totals for Fraud Detection (since hooks haven't run yet)
        const subtotal = lineItems.reduce((acc, item) => acc + ((item.quantity || 0) * (item.unitPrice || 0)), 0);
        const totalTax = (subtotal * taxPercent) / 100;
        const totalAmount = subtotal + totalTax - discount;

        const invoiceData = {
            ...rest,
            companyId: req.company._id,
            lineItems,
            taxPercent,
            discount,
            issueDate,
            subtotal,
            totalAmount,
            createdBy: req.user._id,
        };

        // Run Fraud Detection with actual calculated data
        const { score, notes, fingerprint } = await FraudDetectionService.calculateRisk(invoiceData, req.tenantDb, 'invoice');
        invoiceData.riskScore = score;
        invoiceData.riskNotes = notes;
        invoiceData.fingerprint = fingerprint;

        const invoice = await Invoice.create(invoiceData);
        res.status(201).json({ invoice });
    } catch (err) { next(err); }
});

// PUT /api/invoices/:id
router.put('/:id', protect, async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const { lineItems = [], taxPercent = 0, discount = 0, ...rest } = req.body;

        // We Use findOne + save to trigger pre-save hooks for auto-calculation
        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) return res.status(404).json({ error: 'Not found' });

        Object.assign(invoice, { ...rest, lineItems, taxPercent, discount });
        await invoice.save();

        res.json({ invoice });
    } catch (err) { next(err); }
});

// DELETE /api/invoices/:id
router.delete('/:id', protect, requireAdmin, async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        await Invoice.findByIdAndDelete(req.params.id);
        res.json({ message: 'Deleted' });
    } catch (err) { next(err); }
});

module.exports = router;
