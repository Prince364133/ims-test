const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const crypto = require('crypto');
const FinancialAnalyticsService = require('./src/services/financialAnalytics.service');

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI;
const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || '').slice(0, 32);

function decrypt(text) {
    if (!text || !text.includes(':')) return text;
    try {
        const parts = text.split(':');
        if (parts.length === 3) {
            const [ivHex, encHex, tagHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(tagHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
            decipher.setAuthTag(authTag);
            let decrypted = decipher.update(encHex, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        }
    } catch (err) {
        console.error('Decrypt failed:', err.message);
        return '';
    }
}

async function verify() {
    try {
        console.log('Connecting to main database...');
        await mongoose.connect(MONGO_URI);
        const db = mongoose.connection.useDb('instaura_ims');
        const company = await db.collection('companies').findOne({ slug: 'snapshiksha' });

        if (!company) {
            console.error('Company snapshiksha not found');
            process.exit(1);
        }

        const decryptedUri = decrypt(company._mongoUri);
        if (!decryptedUri) {
            console.error('Failed to decrypt URI');
            process.exit(1);
        }

        console.log('Connecting to tenant database (using decrypted URI)...');
        // Add DB name if not present
        const finalUri = decryptedUri.includes('/?') ? decryptedUri.replace('/?', '/test?') : decryptedUri.includes('?') ? decryptedUri : decryptedUri.endsWith('/') ? decryptedUri + 'test' : decryptedUri + '/test';

        const conn = await mongoose.createConnection(finalUri).asPromise();
        console.log('Connected to tenant DB:', conn.name);

        // Load models safely
        const InvoiceSchema = require('./src/models/Invoice').schema || require('./src/models/Invoice');
        const ExpenseSchema = require('./src/models/Expense').schema || require('./src/models/Expense');
        const SalarySchema = require('./src/models/Salary').schema || require('./src/models/Salary');
        const ProjectSchema = require('./src/models/Project').schema || require('./src/models/Project');

        conn.model('Invoice', InvoiceSchema);
        conn.model('Expense', ExpenseSchema);
        conn.model('Salary', SalarySchema);
        conn.model('Project', ProjectSchema);

        const startDate = '2020-01-01';
        const endDate = new Date().toISOString();

        console.log('Testing getPLReport...');
        const report = await FinancialAnalyticsService.getPLReport(conn, startDate, endDate);
        console.log('Report generated successfully:', JSON.stringify(report, null, 2));

        console.log('Testing getCashFlowForecast...');
        const forecast = await FinancialAnalyticsService.getCashFlowForecast(conn);
        console.log('Forecast generated successfully:', JSON.stringify(forecast, null, 2));

        await conn.close();
        await mongoose.disconnect();
        process.exit(0);
    } catch (err) {
        console.error('Verification failed:', err);
        process.exit(1);
    }
}

verify();
