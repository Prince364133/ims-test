'use strict';

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        type: {
            type: String,
            enum: [
                'project_assigned', 'task_assigned', 'task_updated', 'task_completed',
                'message_received', 'attendance_marked', 'salary_generated',
                'leave_approved', 'leave_rejected', 'system_alert', 'client_update',
                'email_pending', 'invoice_created', 'invoice_sent', 'client_converted',
                'project_archived', 'opportunity_deleted'
            ],
            required: true,
        },
        title: { type: String, required: true },
        message: { type: String, default: '' },
        isRead: { type: Boolean, default: false },
        relatedId: { type: mongoose.Schema.Types.ObjectId, default: null }, // polymorphic ref
        relatedModel: { type: String, default: '' }, // 'Project', 'Task', 'Chat', etc.
        link: { type: String, default: '' }, // frontend URL to navigate to
        actionUrl: { type: String, default: '' }, // mailto: or other external action

        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
// TTL Index: Auto-delete notifications older than 60 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 5184000 });

module.exports = notificationSchema;

