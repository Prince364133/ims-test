'use strict';

const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
    {
        employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        date: { type: String, required: true, index: true }, // YYYY-MM-DD
        status: {
            type: String,
            enum: ['present', 'absent', 'late', 'half_day', 'work_from_home', 'on_leave'],
            default: 'present',
        },
        checkIn: { type: String, default: '' },   // HH:MM
        checkOut: { type: String, default: '' },  // HH:MM
        workHours: { type: Number, default: 0 },   // in decimal hours (e.g. 8.5)
        shiftStatus: { 
            type: String, 
            enum: ['on_time', 'late', 'absent', 'half_day', 'early_exit', 'before_start'],
            default: 'on_time' 
        },
        notes: { type: String, default: '' },
        markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Unique per employee per day
attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

module.exports = attendanceSchema;

