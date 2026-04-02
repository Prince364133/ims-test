'use strict';

const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        action: { type: String, required: true }, // e.g. 'CREATE_PROJECT', 'LOGIN', 'DELETE_USER'
        resourceType: { type: String, default: '' }, // 'project', 'user', 'task'
        resourceId: { type: String, default: '' },
        details: { type: mongoose.Schema.Types.Mixed, default: {} }, // extra context
        ipAddress: { type: String, default: '' },
        userAgent: { type: String, default: '' },

        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } }
);

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ createdAt: -1 });
// TTL Index: Auto-delete logs older than 30 days
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

module.exports = auditLogSchema;

