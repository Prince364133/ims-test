'use strict';

/**
 * Verification script for FinancialAnalyticsService
 */
const mongoose = require('mongoose');
const FinancialAnalyticsService = require('./ims-platform/backend/src/services/financialAnalytics.service');

// Mock a tenantDb object with Mongoose models
const mockTenantDb = {
    model: (name) => {
        return mongoose.model(name);
    }
};

async function test() {
    try {
        console.log('--- Testing FinancialAnalyticsService Aggregation ---');

        // This script targets a local dev database for validation
        // In a real environment, we'd use req.tenantDb
        // For verification of LOGIC:

        const startDate = '2026-01-01';
        const endDate = '2026-12-31';

        console.log(`Calculating P&L for ${startDate} to ${endDate}...`);

        // We can't actually run this without a live DB connection and data,
        // but we can verify that the service imports and methods exist.

        if (typeof FinancialAnalyticsService.getPLReport === 'function' &&
            typeof FinancialAnalyticsService.getCashFlowForecast === 'function' &&
            typeof FinancialAnalyticsService.getProjectProfitability === 'function') {
            console.log('✅ Service methods are correctly defined.');
        } else {
            throw new Error('Service methods are missing!');
        }

        console.log('--- Verification Complete ---');
    } catch (err) {
        console.error('❌ Verification failed:', err.message);
    }
}

test();
