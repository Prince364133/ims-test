const mongoose = require('mongoose');

const documentPageSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Please add a title'],
        trim: true
    },
    slug: {
        type: String,
        required: true,
        unique: true
    },
    category: {
        type: String,
        required: [true, 'Please add a category'],
        enum: ['Getting Started', 'Account Settings', 'Billing', 'Projects', 'CRM', 'HR', 'Finance', 'Security', 'Other'],
        default: 'Other'
    },
    content: {
        type: String,
        required: [true, 'Please add document content']
    },
    published: {
        type: Boolean,
        default: true
    },
    createdBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User',
        required: true
    },
    updatedBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Middleware to auto-generate slug from title if not provided
documentPageSchema.pre('validate', function (next) {
    if (this.title && !this.slug) {
        this.slug = this.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)+/g, '');
    }
    next();
});

module.exports = mongoose.models.DocumentPage || mongoose.model('DocumentPage', documentPageSchema);

