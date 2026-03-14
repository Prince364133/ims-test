'use strict';

const mongoose = require('mongoose');

const holidaySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        date: { type: String, required: true }, // YYYY-MM-DD
        type: {
            type: String,
            enum: ['national', 'optional', 'company'],
            default: 'national',
        },
        description: { type: String, trim: true },
        year: { type: Number, required: true },
    },
    { timestamps: true }
);

module.exports = holidaySchema;

