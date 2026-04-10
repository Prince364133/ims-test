'use strict';
const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema({
    description: String,
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
    invoiceNumber: { type: String },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'CompanyConfig', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' },
    clientName: { type: String, default: '' }, // denormalized
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date },
    lineItems: [lineItemSchema],
    subtotal: { type: Number, default: 0 },
    taxPercent: { type: Number, default: 0 }, // Global tax percent
    taxItems: [{
        name: String,
        amount: Number
    }],
    totalTax: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'], default: 'draft' },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paymentDetails: {
        gatewayOrderId: { type: String, default: '' },
        paymentLink: { type: String, default: '' },
        gatewayPaymentId: { type: String, default: '' },
        paidAt: { type: Date, default: null },
        provider: { type: String, default: '' }
    },
    reminderHistory: [{
        sentAt: { type: Date, default: Date.now },
        daysFromDue: Number
    }],
    fingerprint: { type: String, sparse: true },
    riskScore: { type: Number, default: 0 },
    riskNotes: [String],
}, { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

// Compound Unique Indexes to support Multi-Tenant shared DBs
invoiceSchema.index({ invoiceNumber: 1, companyId: 1 }, { unique: true });
invoiceSchema.index({ fingerprint: 1, companyId: 1 }, { unique: true, sparse: true });

// Auto-calculation logic before save
invoiceSchema.pre('save', async function () {
    // 1. Calculate line item amounts
    let computedSubtotal = 0;
    if (this.lineItems && Array.isArray(this.lineItems)) {
        this.lineItems.forEach(item => {
            item.amount = (item.quantity || 0) * (item.unitPrice || 0);
            computedSubtotal += item.amount;
        });
    }
    this.subtotal = computedSubtotal;

    // 2. Calculate Tax (global tax for now, can be expanded to per-item)
    this.totalTax = (this.subtotal * (this.taxPercent || 0)) / 100;

    // 3. Clear and Populate taxItems if global tax exists
    if (this.taxPercent > 0) {
        this.taxItems = [{ name: 'Tax', amount: this.totalTax }];
    }

    // 4. Calculate Final Total
    this.totalAmount = this.subtotal + this.totalTax - (this.discount || 0);
});

// Auto-generate invoice number before validate
invoiceSchema.pre('validate', async function () {
    if (!this.invoiceNumber) {
        // Count invoices for THIS company only
        const count = await this.constructor.countDocuments({ companyId: this.companyId });
        this.invoiceNumber = `INV-${String(count + 1).padStart(4, '0')}`;
    }
});

module.exports = invoiceSchema;

