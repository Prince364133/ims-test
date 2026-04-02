const mongoose = require('mongoose');
require('dotenv').config();
const Company = require('./src/models/superadmin/Company');
const CategorizationService = require('./src/services/finance/CategorizationService');

async function testExpenseModule() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        // 1. Test Auto-Categorization
        const testCases = [
            { title: 'AWS Cloud Hosting', expected: 'Software/SaaS' },
            { title: 'Uber Ride to Office', expected: 'Travel & Meals' },
            { title: 'Staples Printer Ink', expected: 'Office Supplies' },
            { title: 'Facebook Ad Campaign', expected: 'Marketing' },
            { title: 'Jio Internet Bill', expected: 'Utilities' },
            { title: 'Upwork Developer Fee', expected: 'Professional Services' }
        ];

        console.log('\n--- Testing Auto-Categorization ---');
        for (const tc of testCases) {
            const suggested = CategorizationService.suggestCategory(tc.title);
            console.log(`Title: "${tc.title}" -> Suggested: "${suggested}" | ${suggested === tc.expected ? 'PASS' : 'FAIL'}`);
        }

        // 2. Test Metadata Fetching (Simulate Controller Logic)
        const company = await Company.findOne({ slug: 'saaviksolutions' });
        if (!company) {
            console.error('Company not found');
            process.exit(1);
        }
        const tenantConn = await mongoose.createConnection(company.mongoUri).asPromise();
        
        const Project = tenantConn.model('Project', new mongoose.Schema({}, { strict: false, collection: 'projects' }));
        const Client = tenantConn.model('Client', new mongoose.Schema({}, { strict: false, collection: 'clients' }));

        const projects = await Project.find({ deletedAt: null }).lean();
        const clients = await Client.find({ deletedAt: null }).lean();

        console.log('\n--- Testing Metadata ---');
        console.log(`Projects Found: ${projects.length}`);
        if (projects.length > 0) {
            console.log(` - First Project: ${projects[0].name}`);
        }
        console.log(`Clients Found: ${clients.length}`);

        process.exit(0);
    } catch (err) {
        console.error('Test Failed:', err);
        process.exit(1);
    }
}

testExpenseModule();
