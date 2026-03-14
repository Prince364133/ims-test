const mongoose = require('mongoose');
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

async function checkDb() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to Main DB');
        
        const companySchema = new mongoose.Schema({
            companyName: String,
            adminEmail: String,
            _mongoUri: String
        });
        
        const Company = mongoose.model('Company', companySchema, 'companies');

        const companiesByRaw = await Company.find({});
        console.log('Companies Count:', companiesByRaw.length);

        for (const comp of companiesByRaw) {
            const uri = decrypt(comp._mongoUri);
            console.log(`Company: ${comp.companyName}, Admin: ${comp.adminEmail}, URI: ${uri ? 'Decrypted' : 'FAILED'}`);
            
            if (uri) {
                try {
                    const tenantConn = mongoose.createConnection(uri);
                    await new Promise((resolve, reject) => {
                        const timeout = setTimeout(() => reject(new Error('Timeout')), 10000);
                        tenantConn.once('open', () => {
                            clearTimeout(timeout);
                            resolve();
                        });
                        tenantConn.once('error', (err) => {
                            clearTimeout(timeout);
                            reject(err);
                        });
                    });

                    const User = tenantConn.model('User', new mongoose.Schema({
                        name: String,
                        email: String,
                        roles: [String]
                    }), 'users');

                    const users = await User.find({});
                    console.log(`Users for ${comp.companyName}:`, users.map(u => ({ name: u.name, email: u.email, roles: u.roles })));
                    await tenantConn.close();
                } catch (err) {
                    console.log(`Could not connect to tenant DB for ${comp.companyName}: ${err.message}`);
                }
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error('Check failed:', err);
    }
}

checkDb();
