'use strict';

const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
    {
        title: { type: String, required: [true, 'Task title is required'], trim: true },
        description: { type: String, default: '' },
        status: {
            type: String,
            enum: ['todo', 'in_progress', 'in_review', 'review', 'done'],
            default: 'todo',
        },
        priority: {
            type: String,
            enum: ['low', 'medium', 'high', 'critical'],
            default: 'medium',
        },
        dueDate: { type: Date },
        estimatedHours: { type: Number, default: 0 },
        isOverdueNotified: { type: Boolean, default: false },
        completedOnTime: { type: Boolean, default: null }, // null = not yet done
        completedAt: { type: Date, default: null },
        pointAwarded: { type: Boolean, default: false }, // prevent double-award

        // ── Relations ──────────────────────────────────────────────────────────────
        projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
        assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

        // ── Attachments ────────────────────────────────────────────────────────────
        attachmentUrls: [{ type: String }],

        // ── Soft delete ────────────────────────────────────────────────────────────
        deletedAt: { type: Date, default: null },

        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } }
);

taskSchema.index({ projectId: 1, status: 1 });
taskSchema.index({ assigneeId: 1, status: 1 });
taskSchema.index({ priority: 1, status: 1 });
taskSchema.index({ dueDate: 1 });

taskSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = taskSchema;

