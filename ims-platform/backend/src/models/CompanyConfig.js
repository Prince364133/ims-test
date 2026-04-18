'use strict';

const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/crypto');

const companyConfigSchema = new mongoose.Schema(
    {
        // Onboarding Setup Details
        companyType: { type: String, default: 'General' },
        teamSize: { type: String, default: '' },

        // Branding
        companyName: { type: String, default: '' },
        companyLogo: { type: String, default: '' },
        emailLogo: { type: String, default: '' },
        tagline: { type: String, default: 'Precision in Management' },
        brandColor: { type: String, default: '#6366f1' },
        websiteUrl: { type: String, default: '' },

        // Contact Information
        companyEmail: { type: String, default: '' },
        supportEmail: { type: String, default: '' },
        phoneNumber: { type: String, default: '' },
        officePhone: { type: String, default: '' },
        customerSupportNumber: { type: String, default: '' },

        // Company Details (Legal)
        address: { type: String, default: '' },
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        country: { type: String, default: '' },
        postalCode: { type: String, default: '' },
        gstNumber: { type: String, default: '' },
        registrationNumber: { type: String, default: '' },
        cinNumber: { type: String, default: '' },

        // Financial Details
        bankName: { type: String, default: '' },
        accountHolderName: { type: String, default: '' },
        bankAccountNumber: { type: String, default: '' },
        ifscCode: { type: String, default: '' },
        paymentInstructions: { type: String, default: '' },

        // HR / Document Details
        hrEmail: { type: String, default: '' },
        hrPhone: { type: String, default: '' },
        authorizedSignatory: { type: String, default: '' },
        designation: { type: String, default: '' },
        signatureImage: { type: String, default: '' },

        // Chat Settings
        employeeClientChatAllowed: { type: Boolean, default: true },

        // Payroll Settings
        salaryReleaseDate: { type: Number, default: 1 }, // 1st to 28th
        workingDaysPerMonth: { type: Number, default: 22 },

        // Email Branding Additional
        emailFooterText: { type: String, default: '' },
        copyrightText: { type: String, default: '' },
        socialLinks: {
            facebook: { type: String, default: '' },
            twitter: { type: String, default: '' },
            linkedin: { type: String, default: '' },
            instagram: { type: String, default: '' },
        },

        // Analytics Settings
        plausibleApiKey: { type: String, default: '' },
        plausibleSiteId: { type: String, default: '' },

        // Tenant Payment Integration Settings
        tenantPaymentConfig: {
            activeProvider: { type: String, enum: ['razorpay', 'stripe', 'cashfree', 'manual'], default: 'manual' },
            razorpay: {
                keyId: { type: String, set: encrypt, get: decrypt, default: '' },
                keySecret: { type: String, set: encrypt, get: decrypt, default: '' },
                webhookSecret: { type: String, set: encrypt, get: decrypt, default: '' },
            },
            stripe: {
                publicKey: { type: String, set: encrypt, get: decrypt, default: '' },
                secretKey: { type: String, set: encrypt, get: decrypt, default: '' },
                webhookSecret: { type: String, set: encrypt, get: decrypt, default: '' },
            },
            reminderSettings: {
                enabled: { type: Boolean, default: false },
                schedule: { type: [Number], default: [3, 1, -7] } // 3 days before, 1 day before, 7 days after
            }
        },

        // Enabled Apps/Modules
        enabledApps: {
            type: [String],
            default: ['crm', 'projects', 'hr', 'finance', 'assets', 'insights', 'tools']
        },
        enabledModules: {
            type: [String],
            default: [
                'leads', 'contacts', 'accounts', 'clients', // CRM
                'projects', 'tasks', // Projects
                'employees', 'attendance', // HR
                'invoices', 'finance-overview', // Finance
                'assets', // Assets
                'analytics', 'reports', // Insights
                'chat', 'calendar', 'ai-assistant' // Tools
            ]
        },
        // Attendance Settings
        standardStartTime: { type: String, default: '09:00' }, // HH:MM
        standardEndTime: { type: String, default: '18:00' },   // HH:MM
        gracePeriod: { type: Number, default: 15 }, // in minutes

        // Website Branding & Dynamic Config (for Pureveda / Landing Pages)
        websiteBrandName: { type: String, default: 'Pureveda' },
        websiteOfferPrice: { type: Number, default: 1499 },
        websiteOriginalPrice: { type: Number, default: 2999 },
        websiteWhatsAppNumber: { type: String, default: '' },
        websiteHeroImageUrl: { type: String, default: '' },
        websitePixels: [{
            name: { type: String, default: '' },
            pixelCode: { type: String, default: '' }, // The HTML/JS to inject
            active: { type: Boolean, default: true }
        }]
    },
    {
        timestamps: true,
        toJSON: { getters: true },
        toObject: { getters: true }
    }
);

module.exports = companyConfigSchema;

