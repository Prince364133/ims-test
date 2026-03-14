const { MongoClient } = require('mongodb');
const crypto = require('crypto');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);
const IV_LENGTH = 16;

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
        } else {
            const [ivHex, encHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const encBuf = Buffer.from(encHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
            let decrypted = decipher.update(encBuf);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        }
    } catch (err) {
        return '';
    }
}

async function promote() {
    let mainClient;
    try {
        mainClient = new MongoClient(process.env.MONGO_URI);
        await mainClient.connect();
        const mainDb = mainClient.db('ims_db');
        const company = await mainDb.collection('companies').findOne({ companyName: 'Zsnapy' });
        
        if (!company) {
            console.log('Company Zsnapy not found');
            return;
        }

        const uri = decrypt(company._mongoUri);
        console.log('Connecting to tenant DB...');
        const tenantClient = new MongoClient(uri);
        await tenantClient.connect();
        const tenantDb = tenantClient.db(); // Auto-detect from URI

        const result = await tenantDb.collection('users').updateOne(
            { email: 'zsnapypro@gmail.com' },
            { $set: { roles: ['admin'], role: 'admin' } }
        );
        console.log('Update result:', result);

        await tenantClient.close();
    } catch (err) {
        console.error(err);
    } finally {
        if (mainClient) await mainClient.close();
    }
}

promote();
