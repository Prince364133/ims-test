const mongoose = require('mongoose');

const calendarTemplateSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    templateName: { type: String, required: true },
    industry: { type: String, default: '' },
    platformPresets: { type: [String], default: [] },
    defaultPillars: { type: [String], default: [] },
    defaultTone: { type: String, default: '' },
    contentMixRatio: {
        reels: { type: Number, default: 0 },
        posts: { type: Number, default: 0 },
        carousels: { type: Number, default: 0 }
    },
    usageCount: { type: Number, default: 0 },
    isPublic: { type: Boolean, default: false }
}, {
    timestamps: true
});

module.exports = calendarTemplateSchema;
