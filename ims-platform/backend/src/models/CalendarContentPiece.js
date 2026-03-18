const mongoose = require('mongoose');

const calendarContentPieceSchema = new mongoose.Schema({
    calendarId: { type: mongoose.Schema.Types.ObjectId, ref: 'ContentCalendar', required: true },
    weekNumber: { type: Number, default: 1 },
    dateScheduled: { type: Date },
    platform: { type: String, default: '' },
    contentType: { type: String, default: '' },
    pillar: { type: String, default: '' },
    headline: { type: String, default: '' },
    adCopyFull: { type: String, default: '' },
    videoScriptOrHooks: { type: String, default: '' },
    callToAction: { type: String, default: '' },
    hashtagsResearched: { type: String, default: '' },
    visualAssetsBrief: { type: String, default: '' },
    engagementTarget: {
        estimatedImpressions: { type: String, default: '' },
        estimatedEngagementPercent: { type: Number, default: 0 },
        estimatedShares: { type: String, default: '' }
    },
    postingTimeTz: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['ready', 'in_progress', 'pending_review', 'published'], default: 'ready' },
    viralScore: { type: Number, min: 1, max: 10, default: 5 },
    performanceData: { type: mongoose.Schema.Types.Mixed, default: {} }
}, {
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

module.exports = calendarContentPieceSchema;
