'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const SalesService = require('./src/services/sales.service');
const dbManager = require('./src/utils/dbManager');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ims-superadmin';

async function runTests() {
    try {
        console.log('--- Starting CRM Algorithm & Multi-Tenancy Tests ---');
        await mongoose.connect(MONGO_URI);
        const Company = require('./src/models/superadmin/Company');

        // Let's use two companies to test isolation
        const company1 = await Company.findOne({ adminEmail: 'saaviksolutions@gmail.com' });
        if (!company1) throw new Error('Company 1 not found for saaviksolutions');

        console.log(`[TEST] Found Tenant 1: ${company1.companyName}`);

        const conn1 = await dbManager.getTenantConnection(company1._id, company1.mongoUri);
        const models1 = conn1.models;
        const User1 = models1.User;

        // Clear old test data
        await models1.Lead.deleteMany({ name: /Test Lead/ });
        await models1.Opportunity.deleteMany({ title: /Test Deal/ });

        const dummyRep = await User1.findOne({ role: 'employee' }) || { _id: new mongoose.Types.ObjectId() };

        // 1. Create a Lead and test Lead Scoring & Deduplication
        console.log('\n[TEST] 1. Creating Leads & Deduplicating -------------');
        const leadA = await models1.Lead.create({
            name: 'Test Lead A',
            company: 'Test Corp Alpha',
            email: 'alpha@test.com',
            source: 'inbound',
            industry: 'Technology',
            companySize: 50,
            assignedSalesRep: dummyRep._id
        });

        // Trigger background score calculation
        const Settings = conn1.models.Settings || conn1.model('Settings', new mongoose.Schema({ salesConfig: Object }, { strict: false }));
        let settings = await Settings.findOne();
        if (!settings) settings = { salesConfig: {} }; // Mock if empty

        await SalesService.calculateLeadScore(conn1, leadA._id, settings);

        const refreshedLeadA = await models1.Lead.findById(leadA._id);
        console.log(`-> Lead A Score Calculated: ${refreshedLeadA.leadScore} (Engagement: ${refreshedLeadA.engagementScore})`);

        console.log('-> Testing Deduplication (Levenshtein)');
        const dupCheck = await SalesService.findDuplicateLeads(conn1, 'Test Lead A1', 'alpha1@test.com');
        console.log(`-> Duplicates found: ${dupCheck.length > 0 ? 'YES' : 'NO'}`);

        // 2. Create Opportunities & Test Win Probability
        console.log('\n[TEST] 2. Opportunities, Forecasting & Win Probability-');
        const deal = await models1.Opportunity.create({
            title: 'Test Deal 100K',
            value: 100000,
            stage: 'Proposal',
            pipeline: 'Standard',
            expectedCloseDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // 15 days from now
            probability: 50,
            owner: dummyRep._id,
            status: 'Open'
        });

        await SalesService.calculateWinProbability(conn1, deal._id, settings);
        const refreshedDeal = await models1.Opportunity.findById(deal._id);
        console.log(`-> Deal probability automatically adjusted to: ${refreshedDeal.probability}%`);

        // 3. Test Churn Risk on an Account
        console.log('\n[TEST] 3. Customer Lifetime Value & Churn Risk --------');
        const account = await models1.Account.create({
            companyName: 'Test Client Ltd',
            industry: 'SaaS',
            companySize: 200,
            accountManager: dummyRep._id,
            totalRevenue: 50000,
            status: 'Active',
            lastInteractionDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000) // 40 days ago
        });

        await SalesService.calculateCLV(conn1, account._id);
        const refreshedAccount = await models1.Account.findById(account._id);
        console.log(`-> Account Health Status: ${refreshedAccount.healthStatus || 'Calculated'} (Last Interaction: 40 days ago)`);
        console.log(`-> Account CLV: $${refreshedAccount.clv || 0}`);

        // 4. Test Email Engagement Webhook Simulation
        console.log('\n[TEST] 4. Email Engagement Simulation -----------------');
        console.log(`-> Tracking email replies and updating engagement`);
        const engagementIncrease = SalesService.calculateEmailEngagement(1, 0, 1);
        await models1.Lead.findByIdAndUpdate(leadA._id, { $inc: { engagementScore: engagementIncrease } });
        const engagedLead = await models1.Lead.findById(leadA._id);
        console.log(`-> Lead Engagement score increased to: ${engagedLead.engagementScore}`);

        // 5. Check Dashboard Analytics Generation
        console.log('\n[TEST] 5. Full Dashboard Analytics Pipeline -----------');
        const funnel = await SalesService.calculateFunnelConversion(conn1);
        const forecast = await SalesService.calculateWeightedForecast(conn1, new Date().toISOString().substring(0, 7));
        const anomalies = await SalesService.detectActivityAnomalies(conn1, dummyRep._id);

        console.log(`-> Funnel Metrics: ${JSON.stringify(funnel)}`);
        console.log(`-> Revenue Forecast: $${forecast.totalWeighted || 0}`);
        console.log(`-> Anomalies Found: ${anomalies || 'None'}`);

        // Clean up
        await models1.Lead.findByIdAndDelete(leadA._id);
        await models1.Opportunity.findByIdAndDelete(deal._id);
        await models1.Account.findByIdAndDelete(account._id);
        await conn1.close();

        console.log('\n--- Tests Completed Successfully ---');
        process.exit(0);

    } catch (err) {
        console.error('\n[ERROR] Test Failed:', err);
        process.exit(1);
    }
}

runTests();
