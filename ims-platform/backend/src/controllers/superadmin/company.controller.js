'use strict';
const Company = require('../../models/superadmin/Company');
const Subscription = require('../../models/superadmin/Subscription');
const bcrypt = require('bcryptjs');
const User = require('../../models/User');

exports.list = async (req, res) => {
    try {
        const { page = 1, limit = 20, search = '', status } = req.query;
        const filter = {};
        if (search) filter.$or = [
            { companyName: { $regex: search, $options: 'i' } },
            { adminEmail: { $regex: search, $options: 'i' } },
        ];
        if (status) filter.subscriptionStatus = status;
        const [companies, total] = await Promise.all([
            Company.find(filter).populate('subscriptionPlan', 'planName price').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
            Company.countDocuments(filter),
        ]);
        res.json({ companies, total, page: Number(page), totalPages: Math.ceil(total / limit) });
    } catch (err) { res.status(500).json({ error: 'Failed to list companies' }); }
};

exports.getOne = async (req, res) => {
    try {
        const company = await Company.findById(req.params.id).populate('subscriptionPlan');
        if (!company) return res.status(404).json({ error: 'Company not found' });
        const subscriptions = await Subscription.find({ companyId: company._id }).populate('planId', 'planName price').sort({ createdAt: -1 }).limit(10);
        res.json({ company: { ...company.toObject(), mongoUri: company.getMaskedUri() }, subscriptions });
    } catch (err) { res.status(500).json({ error: 'Failed to fetch company' }); }
};

exports.suspend = async (req, res) => {
    try {
        const { reason } = req.body;
        const company = await Company.findByIdAndUpdate(req.params.id, {
            isSuspended: true, subscriptionStatus: 'suspended', suspendedReason: reason, suspendedAt: new Date(),
        }, { new: true });
        if (!company) return res.status(404).json({ error: 'Company not found' });
        res.json({ message: 'Company suspended', company });
    } catch (err) { res.status(500).json({ error: 'Failed to suspend company' }); }
};

exports.unsuspend = async (req, res) => {
    try {
        const company = await Company.findByIdAndUpdate(req.params.id, {
            isSuspended: false, subscriptionStatus: 'active', suspendedReason: null, suspendedAt: null,
        }, { new: true });
        if (!company) return res.status(404).json({ error: 'Company not found' });
        res.json({ message: 'Company unsuspended', company });
    } catch (err) { res.status(500).json({ error: 'Failed to unsuspend company' }); }
};

exports.deleteCompany = async (req, res) => {
    try {
        const { confirm } = req.body;
        if (confirm !== 'DELETE') return res.status(400).json({ error: 'Please type DELETE to confirm' });

        // Use LifecycleService for comprehensive cleanup (Users, Mappings, Subscriptions, Tenant DB)
        await LifecycleService.performFullDelete(req.params.id);

        res.json({ message: 'Company and all associated data deleted permanently' });
    } catch (err) {
        console.error('[Company Controller] Delete failed:', err.message);
        res.status(500).json({ error: `Failed to delete company: ${err.message}` });
    }
};

exports.bulkDelete = async (req, res) => {
    try {
        const { companyIds, confirm } = req.body;
        if (confirm !== 'DELETE') return res.status(400).json({ error: 'Please type DELETE to confirm' });
        if (!Array.isArray(companyIds) || companyIds.length === 0) {
            return res.status(400).json({ error: 'No companies selected' });
        }

        const results = { success: [], failed: [], total: companyIds.length };
        
        console.log(`[Company Controller] Starting bulk delete for ${companyIds.length} companies...`);

        // We process sequentially to avoid overloading the system during DB drops
        for (const id of companyIds) {
            try {
                await LifecycleService.performFullDelete(id);
                results.success.push(id);
                console.log(`[Company Controller] Bulk delete success for: ${id}`);
            } catch (err) {
                console.error(`[Company Controller] Bulk delete failed for ${id}:`, err.message);
                results.failed.push({ id, error: err.message });
            }
        }

        const successCount = results.success.length;
        const failCount = results.failed.length;

        // Return 200 even if some failed, so the frontend can show partial results
        res.json({ 
            message: `Processed ${companyIds.length} companies: ${successCount} deleted, ${failCount} failed.`,
            results,
            success: successCount > 0
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to process bulk deletion' });
    }
};

exports.resetAdminPassword = async (req, res) => {
    try {
        const company = await Company.findById(req.params.id);
        if (!company) return res.status(404).json({ error: 'Company not found' });
        const { newPassword } = req.body;
        if (!newPassword || newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
        const hashed = await bcrypt.hash(newPassword, 12);
        await User.findOneAndUpdate({ email: company.adminEmail }, { password: hashed });
        res.json({ message: `Admin password reset for ${company.adminEmail}` });
    } catch (err) { res.status(500).json({ error: 'Failed to reset password' }); }
};

const LifecycleService = require('../../services/superadmin/lifecycle.service');

exports.create = async (req, res) => {
    try {
        let company = await Company.create(req.body);
        // Initialize Lifecycle fields (Trial Dates, Status)
        company = await LifecycleService.handleOnboarding(company);
        res.status(201).json({ company });
    } catch (err) {
        if (err.code === 11000) return res.status(400).json({ error: 'Company with this email or name already exists' });
        res.status(500).json({ error: 'Failed to create company' });
    }
};
