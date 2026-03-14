'use strict';
const mongoose = require('mongoose');

const tenantUserMappingSchema = new mongoose.Schema({
    email: { type: String, required: true, lowercase: true, trim: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true }
}, { timestamps: true });

// CVE-7 Fix: Compound unique index prevents duplicate entries for same user+company pair
// This also supports multi-workspace: same email CAN map to multiple companies
tenantUserMappingSchema.index({ email: 1, companyId: 1 }, { unique: true });

module.exports = mongoose.model('TenantUserMapping', tenantUserMappingSchema);
