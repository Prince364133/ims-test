'use strict';

const mongoose = require('mongoose');

const favoriteItemSchema = new mongoose.Schema({
    recordId: { type: String, required: true },
    type: {
        type: String,
        required: true,
        enum: ['Lead', 'Opportunity', 'Project', 'Task', 'Client', 'Invoice', 'User', 'Module']
    },
    label: { type: String, required: true },
    href: { type: String, required: true },
    icon: { type: String } // Icon name for modules
}, { _id: false });

const recentItemSchema = new mongoose.Schema({
    recordId: { type: String, required: true },
    type: { type: String, required: true },
    label: { type: String, required: true },
    href: { type: String, required: true },
    icon: { type: String },
    viewedAt: { type: Date, default: Date.now }
}, { _id: false });

const userPreferenceSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    favorites: [favoriteItemSchema],
    recentItems: [recentItemSchema],
    sidebarCollapsed: { type: Boolean, default: false }
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

// Limit recent items to top 20
userPreferenceSchema.pre('save', async function () {
    if (this.recentItems && this.recentItems.length > 20) {
        this.recentItems = this.recentItems.slice(0, 20);
    }
});

module.exports = userPreferenceSchema;

