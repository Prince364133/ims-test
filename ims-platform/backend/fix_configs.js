
const mongoose = require('mongoose');
require('dotenv').config();

const Company = require('./src/models/superadmin/Company');
const CompanyConfigSchema = require('./src/models/CompanyConfig').schema;

// Default full list from schema
const ALL_APPS = ['crm', 'projects', 'hr', 'finance', 'assets', 'insights', 'tools'];
const ALL_MODULES = [
    'leads', 'contacts', 'accounts', 'clients', // CRM
    'projects', 'tasks', // Projects
    'employees', 'attendance', // HR
    'invoices', 'finance-overview', // Finance
    'assets', // Assets
    'analytics', 'reports', // Insights
    'chat', 'calendar', 'ai-assistant', // Tools
    'inventory', 'quotes', 'revenue', 'activities', 'opportunities', 'contracts', 'forecasting', 'timetracking', 'goals', 'hrms', 'recruitment', 'reviews', 'holidays', 'onboarding', 'leaves', 'vendors', 'salary', 'docs', 'documents', 'meeting', 'emails'
];

async function fixTenantConfigs() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('--- System DB Connected ---');

        const companies = await Company.find();
        for (const company of companies) {
            const mongoUri = company.mongoUri;
            if (!mongoUri) continue;

            try {
                const conn = await mongoose.createConnection(mongoUri).asPromise();
                const CompanyConfig = conn.model('CompanyConfig', CompanyConfigSchema);
                
                let config = await CompanyConfig.findOne();
                if (!config) {
                    console.log(`Creating missing config for ${company.companyName}`);
                    await CompanyConfig.create({
                        enabledApps: ALL_APPS,
                        enabledModules: ALL_MODULES
                    });
                } else {
                    console.log(`Updating config for ${company.companyName}`);
                    config.enabledApps = Array.from(new Set([...(config.enabledApps || []), ...ALL_APPS]));
                    config.enabledModules = Array.from(new Set([...(config.enabledModules || []), ...ALL_MODULES]));
                    await config.save();
                }
                await conn.close();
            } catch (err) {
                console.error(`Error fixing ${company.companyName}: ${err.message}`);
            }
        }

        await mongoose.disconnect();
        console.log('--- Done ---');
    } catch (error) {
        console.error('Fix script failed:', error);
    }
}

fixTenantConfigs();
