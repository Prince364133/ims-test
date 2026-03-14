'use strict';

const mongoose = require('mongoose');

const meetingLogSchema = new mongoose.Schema(
    {
        meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'CalendarEvent', index: true },
        roomId: { type: String, required: true, index: true },
        title: { type: String, default: '' },
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        startTime: { type: Date, default: Date.now },
        endTime: { type: Date, default: null },
        status: { type: String, enum: ['active', 'completed'], default: 'active' },
        participants: [
            {
                userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                joinTime: { type: Date, default: Date.now },
                leaveTime: { type: Date, default: null },
                duration: { type: Number, default: 0 } // in seconds
            }
        ]
    },
    { timestamps: true }
);

module.exports = meetingLogSchema;

