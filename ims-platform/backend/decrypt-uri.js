const crypto = require('crypto');

const ENCRYPTION_KEY = 'ims_platform_encryption_key_32_chars_long!!'.slice(0, 32);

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
            console.log('Not a 3-part GCM string');
            return null;
        }
    } catch (err) {
        console.error('Decryption failed:', err.message);
        return null;
    }
}

const encryptedUri = '5a4b3ffd266e75979f313ff5cccc8078:1c3f4dc204ec0987760eca26ce4eec9386b449e765e17c28be8f63e1fe72cc30f02ddf791d4028551193c1120c00a4cbd7e84234a65c8a584d6ae600ca4fce34f2bb45ca030a257a3d30167f43aa0c3e1568563f7ff25ab5929b1efef2068365:d1ba198577a1d11e273ac3902edf945c';
console.log('Decrypted URI:', decrypt(encryptedUri));
