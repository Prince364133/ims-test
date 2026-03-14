const crypto = require('crypto');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: '.env' });

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);

function decrypt(text) {
    if (!text || !text.includes(':')) return text;
    try {
        const [ivHex, encHex] = text.split(':');
        const iv = Buffer.from(ivHex, 'hex');
        const encBuf = Buffer.from(encHex, 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encBuf);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (err) {
        console.error('Decryption failed:', err.message);
        return text;
    }
}

const encryptedUri = "aa68d264d2cfa5301a1af5c77cd90a90:576a6aace204f0f83a952e29d403c8a845c6ba4359bf51974dcc1f509a2df82e002373185c55e5748aafa9fdb1db5639213158c292aedebdbeaa99ef4e7a2ecb145e1d057019b07dac8a3fe9e66ac520d7dc78c6f4a230de555f12befa:0672a5b911fbc0c35784f7215c69c4b2";
console.log('Decrypted URI:', decrypt(encryptedUri));
