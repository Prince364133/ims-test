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

async function run() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const Company = mongoose.model('Company', new mongoose.Schema({
            companyName: String,
            _mongoUri: String
        }), 'companies');

        const company = await Company.findOne({ companyName: 'Zsnapy' });
        const uri = decrypt(company._mongoUri);
        await mongoose.disconnect();

        const tenantConn = await mongoose.createConnection(uri).asPromise();
        console.log('Connected to tenant DB');
        
        const User = tenantConn.model('User', new mongoose.Schema({
            email: String,
            roles: [String],
            role: String
        }), 'users');

        const user = await User.findOne({ email: 'zsnapypro@gmail.com' });
        console.log('Current user:', user);

        const result = await User.updateOne(
            { email: 'zsnapypro@gmail.com' },
            { $set: { roles: ['admin'], role: 'admin' } }
        );
        console.log('Update Result:', result);

        await tenantConn.close();
    } catch (err) {
        console.error(err);
    }
}

run();
