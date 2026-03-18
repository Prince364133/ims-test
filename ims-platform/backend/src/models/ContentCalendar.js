const mongoose = require('mongoose');

const contentCalendarSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    brandName: { type: String, required: true, trim: true },
    industry: { type: String, default: '' },
    subdomain: { type: String, default: '' },
    targetAudience: { type: String, default: 'Mixed' },
    platforms: { type: [String], default: [] },
    calendarDuration: { type: String, default: '' },
    frequency: { type: String, default: '' },
    startDate: { type: Date },
    endDate: { type: Date },
    timezone: { type: String, default: 'UTC' },
    contentPillars: { type: [String], default: [] },
    tone: { type: String, default: '' },
    engagementGoal: { type: String, default: '' },
    hashtagStrategy: { type: String, default: '' },
    competitors: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'active', 'archived', 'processing', 'failed'], default: 'draft' },
    isTemplate: { type: Boolean, default: false },
    templateName: { type: String, default: '' },
    totalPieces: { type: Number, default: 0 },
    reelsCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
    carouselsCount: { type: Number, default: 0 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, {
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

module.exports = contentCalendarSchema;
