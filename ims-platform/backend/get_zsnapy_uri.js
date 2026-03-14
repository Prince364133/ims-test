const mongoose = require('mongoose');
const crypto = require('crypto');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);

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

async function getUri() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const comp = await mongoose.connection.db.collection('companies').findOne({ companyName: 'Zsnapy' });
        console.log('Zsnapy Decrypted URI:', decrypt(comp._mongoUri));
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

getUri();
