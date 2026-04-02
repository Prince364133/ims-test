'use strict';

const mongoose = require('mongoose');

const salarySchema = new mongoose.Schema(
    {
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
        employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        month: { type: String, required: true }, // YYYY-MM
        baseSalary: { type: Number, required: true, min: 0 },
        deductions: { type: Number, default: 0, min: 0 },
        bonuses: { type: Number, default: 0, min: 0 },
        netSalary: { type: Number, required: true, min: 0 },
        status: {
            type: String,
            enum: ['pending', 'hr_approved', 'approved', 'paid', 'processing', 'failed', 'rejected'],
            default: 'pending',
        },
        paidAt: { type: Date, default: null },
        notes: { type: String, default: '' },
        generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

        // Attendance Breakdown
        totalDays: { type: Number, default: 0 },
        presentDays: { type: Number, default: 0 },
        absentDays: { type: Number, default: 0 },
        halfDays: { type: Number, default: 0 },
        paidLeaves: { type: Number, default: 0 },
        unpaidLeaves: { type: Number, default: 0 },
        holidayCount: { type: Number, default: 0 },
        lateDays: { type: Number, default: 0 },
        perDaySalary: { type: Number, default: 0 },
        overtimeHours: { type: Number, default: 0 },

        // Payout Tracking
        payoutId: { type: String, default: '' }, // Provider payout ID
        payoutStatus: { type: String, default: '' },
    },
    { 
        timestamps: true,
        toJSON: { virtuals: true, getters: true },
        toObject: { virtuals: true, getters: true }
    }
);

// Unique salary record per employee per month per company
salarySchema.index({ companyId: 1, employeeId: 1, month: 1 }, { unique: true });
salarySchema.index({ companyId: 1, status: 1 });
salarySchema.index({ companyId: 1, month: 1 });

module.exports = salarySchema;
