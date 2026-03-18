'use strict';
const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
    companyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        lowercase: true,
        trim: true
    },
    phone: String,
    category: {
        type: String,
        enum: ['IT', 'Office', 'Marketing', 'Legal', 'Consulting', 'Supplies', 'Other'],
        default: 'Other'
    },
    taxId: String,
    address: {
        street: String,
        city: String,
        state: String,
        zip: String,
        country: { type: String, default: 'India' }
    },
    bankDetails: {
        accountNumber: String,
        ifsc: String,
        bankName: String,
        accountHolderName: String,
        verificationStatus: {
            type: String,
            enum: ['unverified', 'pending', 'verified', 'failed'],
            default: 'unverified'
        }
    },
    status: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active'
    }
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

vendorSchema.index({ companyId: 1, name: 1 });
vendorSchema.index({ companyId: 1, status: 1 });

module.exports = vendorSchema;
