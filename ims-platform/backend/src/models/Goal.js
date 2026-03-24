'use strict';

const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '' },
        type: { type: String, enum: ['personal', 'team', 'company'], default: 'personal' },
        status: {
            type: String,
            enum: ['active', 'completed', 'cancelled', 'on_hold', 'paused'],
            default: 'active',
        },
        progress: { type: Number, default: 0, min: 0, max: 100 },
        dueDate: { type: Date },
        targetDate: { type: Date }, // Keep for compatibility if any
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
        keyResults: [
            {
                text: { type: String, required: true },
                done: { type: Boolean, default: false },
            },
        ],
        deletedAt: { type: Date, default: null },
    },
    { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } }
);

goalSchema.index({ ownerId: 1, status: 1 });
goalSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = goalSchema;

