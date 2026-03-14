'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const Plan = require('./src/models/superadmin/Plan');
const { connectDB } = require('./src/config/db');

const seedPlans = async () => {
    try {
        await connectDB();
        console.log('🌱 Starting subscription plans seeding...');

        const plans = [
            {
                planName: 'Starter (Trial)',
                price: 0,
                currency: 'INR',
                billingCycle: 'monthly',
                maxUsers: 5,
                maxProjects: 3,
                maxStorageGB: 2,
                trialDays: 14,
                features: ['Basic Task Management', '3 Projects', '5 Users', 'Email Support'],
                isActive: true,
                isPopular: false
            },
            {
                planName: 'Professional',
                price: 999,
                currency: 'INR',
                billingCycle: 'monthly',
                maxUsers: 20,
                maxProjects: 15,
                maxStorageGB: 10,
                trialDays: 0,
                features: ['Advanced Analytics', 'Unlimited Projects', '20 Users', 'Priority Support', 'Custom Branding'],
                isActive: true,
                isPopular: true
            },
            {
                planName: 'Enterprise',
                price: 4999,
                currency: 'INR',
                billingCycle: 'monthly',
                maxUsers: 100,
                maxProjects: 100,
                maxStorageGB: 50,
                trialDays: 0,
                features: ['White Labeling', 'Dedicated Account Manager', 'SLA Guarantee', '100 Users', 'Full API Access'],
                isActive: true,
                isPopular: false
            }
        ];

        // Clear existing plans (optional - user said "feed here some plans", better to avoid duplicates)
        await Plan.deleteMany({});
        console.log('🗑️ Existing plans cleared.');

        await Plan.insertMany(plans);
        console.log('✅ Subscription plans seeded successfully!');

        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
};

seedPlans();
