'use strict';
const mongoose = require('mongoose');

const salesForecastSchema = new mongoose.Schema({
    period: { type: String, required: true }, // e.g., '2023-11' for monthly, '2023-Q4' for quarterly
    type: { type: String, enum: ['monthly', 'quarterly', 'yearly'], required: true },
    expectedRevenue: { type: Number, default: 0 },
    weightedRevenue: { type: Number, default: 0 }, // Expected * Win%
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Nullable, if null = company wide

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true });

salesForecastSchema.index({ period: 1, owner: 1, type: 1 });

module.exports = salesForecastSchema;

