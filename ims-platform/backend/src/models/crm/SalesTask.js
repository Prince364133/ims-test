'use strict';
const mongoose = require('mongoose');

const salesTaskSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    dueDate: { type: Date },
    relatedLead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
    relatedDeal: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity' },
    relatedAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
        type: String,
        enum: ['pending', 'in_progress', 'completed'],
        default: 'pending'
    },
    deletedAt: { type: Date, default: null }
}, { timestamps: true });

salesTaskSchema.index({ assignedTo: 1, status: 1 });

salesTaskSchema.pre(/^find/, function (next) {
    if (!this._conditions.deletedAt) this.where({ deletedAt: null });
    next();
});

module.exports = salesTaskSchema;

