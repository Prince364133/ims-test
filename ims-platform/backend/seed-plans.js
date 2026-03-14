'use strict';

/**
 * Plan Seeding Script
 * Seeds standard plans into the system database.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Plan = require('./src/models/superadmin/Plan');

const plans = [
    {
        planName: 'Trial Plan',
        price: 0,
        currency: 'INR',
        billingCycle: 'monthly',
        maxUsers: 5,
        maxProjects: 2,
        maxStorageGB: 1,
        features: [
            'Basic Features Access',
            '14 Days Trial',
            'Community Support'
        ],
        isActive: true,
        isPopular: false,
        trialDays: 14
    },
    {
        planName: 'Basic Plan',
        price: 999,
        currency: 'INR',
        billingCycle: 'monthly',
        maxUsers: 10,
        maxProjects: 5,
        maxStorageGB: 5,
        features: [
            'Basic Project Management',
            'HR & Attendance',
            'Employee Directory',
            'Standard Support'
        ],
        isActive: true,
        isPopular: false
    },
    {
        planName: 'Pro Plan',
        price: 2499,
        currency: 'INR',
        billingCycle: 'monthly',
        maxUsers: 50,
        maxProjects: 25,
        maxStorageGB: 50,
        features: [
            'Advanced Project Management',
            'CRM & Sales Pipelines',
            'Asset Management',
            'Priority Support',
            'Custom Reporting'
        ],
        isActive: true,
        isPopular: true
    },
    {
        planName: 'Enterprise Plan',
        price: 9999,
        currency: 'INR',
        billingCycle: 'monthly',
        maxUsers: 999,
        maxProjects: 999,
        maxStorageGB: 500,
        features: [
            'All Pro Features',
            'Multi-Currency Support',
            'Dedicated Account Manager',
            'Custom Integrations',
            'Advanced Security Controls'
        ],
        isActive: true,
        isPopular: false
    }
];

async function seedPlans() {
    try {
        console.log('🔌 Connecting to system MongoDB...');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected.');

        // Verify we are in the right DB
        console.log(`📡 Target DB: ${mongoose.connection.db.databaseName}`);

        console.log('🧹 Cleaning existing plans...');
        await Plan.deleteMany({});

        console.log('🌱 Seeding plans...');
        const createdPlans = await Plan.create(plans);
        console.log(`✅ Seeded ${createdPlans.length} plans successfully!`);

        plans.forEach((p, i) => {
            console.log(`   - ${p.planName}: _id: ${createdPlans[i]._id}`);
        });

        await mongoose.disconnect();
        console.log('👋 Disconnected.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err.message);
        process.exit(1);
    }
}

seedPlans();
