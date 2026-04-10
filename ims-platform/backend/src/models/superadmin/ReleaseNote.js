'use strict';
const mongoose = require('mongoose');

const releaseNoteSchema = new mongoose.Schema({
    version: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    features: [{
        name: { type: String, required: true },
        description: { type: String },
        navLink: { type: String },
        videoUrl: { type: String },
        guideUrl: { type: String },
    }],
    isActive: { type: Boolean, default: true },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SuperAdmin' },
}, { timestamps: true });

releaseNoteSchema.index({ version: -1, createdAt: -1 });

module.exports = mongoose.model('ReleaseNote', releaseNoteSchema);
