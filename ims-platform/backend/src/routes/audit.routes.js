'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireManager } = require('../middleware/rbac');
const AuditLog = require('../models/AuditLog');

// GET /api/audit — list audit logs (manager/admin only)
router.get('/', protect, requireManager, async (req, res, next) => {
    try {
        const { page = 1, limit = 50, action, userId, startDate, endDate } = req.query;
        const AuditLogModel = req.tenantDb ? req.tenantDb.model('AuditLog') : AuditLog;
        
        const query = {};
        if (action) query.action = new RegExp(action, 'i');
        if (userId) query.userId = userId;
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (Number(page) - 1) * Number(limit);
        const [logs, total] = await Promise.all([
            AuditLogModel.find(query)
                .populate('userId', 'name email role')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            AuditLogModel.countDocuments(query),
        ]);
        res.json({ logs, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
    } catch (err) { next(err); }
});

// Utility to write audit log (used by other controllers)
router.log = async ({ userId, action, resourceType = '', resourceId = '', details = {}, req }) => {
    try {
        const AuditLogModel = (req && req.tenantDb) ? req.tenantDb.model('AuditLog') : AuditLog;
        await AuditLogModel.create({
            userId,
            action,
            resourceType,
            resourceId: String(resourceId),
            details,
            ipAddress: req?.ip || '',
            userAgent: req?.headers?.['user-agent'] || '',
        });
    } catch (e) { /* swallow */ }
};

module.exports = router;
