'use strict';
const PayoutService = require('../services/finance/PayoutService');
const FraudDetectionService = require('../services/finance/FraudDetectionService');

/**
 * Controller for Vendor Management
 */

// Vendors
exports.getVendors = async (req, res) => {
    try {
        const Vendor = req.tenantDb.model('Vendor');
        const vendors = await Vendor.find().sort({ name: 1 });
        res.json(vendors);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.createVendor = async (req, res) => {
    try {
        const Vendor = req.tenantDb.model('Vendor');
        const vendor = await Vendor.create({
            ...req.body,
            companyId: req.company._id
        });
        res.status(201).json(vendor);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

exports.updateVendor = async (req, res) => {
    try {
        const Vendor = req.tenantDb.model('Vendor');
        const vendor = await Vendor.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!vendor) return res.status(404).json({ error: 'Vendor not found' });
        res.json(vendor);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

// Bills
exports.getBills = async (req, res) => {
    try {
        const VendorBill = req.tenantDb.model('VendorBill');
        const bills = await VendorBill.find()
            .populate('vendorId', 'name email bankDetails')
            .sort({ dueDate: 1 });
        res.json(bills);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.createBill = async (req, res) => {
    try {
        const VendorBill = req.tenantDb.model('VendorBill');
        const billData = {
            ...req.body,
            companyId: req.company._id
        };

        // Run Fraud Detection
        const { score, notes, fingerprint } = await FraudDetectionService.calculateRisk(billData, req.tenantDb, 'bill');
        billData.riskScore = score;
        billData.riskNotes = notes;
        billData.fingerprint = fingerprint;

        const bill = await VendorBill.create(billData);
        res.status(201).json(bill);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

exports.updateBillStatus = async (req, res) => {
    try {
        const VendorBill = req.tenantDb.model('VendorBill');
        const { status } = req.body;
        const bill = await VendorBill.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );
        if (!bill) return res.status(404).json({ error: 'Bill not found' });
        res.json(bill);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

// Payouts
exports.initiatePayout = async (req, res) => {
    try {
        const { billId } = req.params;
        const result = await PayoutService.initiateVendorPayout(req.tenantDb, billId);
        res.json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};
