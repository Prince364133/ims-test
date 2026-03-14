const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, 'backend/.env') });

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
if (!ENCRYPTION_KEY) {
    console.error('ENCRYPTION_KEY not found');
    process.exit(1);
}

const key = Buffer.from(ENCRYPTION_KEY.slice(0, 32));

function decrypt(text) {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift(), 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
}

const encryptedUri = "f3400b814eb97f904ef609639b83a8a2:5e7dd95a4a61c09485fee3892625dd6130e773a86aa9bc554ad5b351bd6a59cc6aca2a470f740cbab0683516bfa598851646f0ec54186b0919e53eccaeb6c6edcbcdd8e5f5a35cad76a8ed926270b1d8f6209e28f051681333b6917ff43e0db4:e0ffb65ee8659af81f9c616fe5d25259";

try {
    console.log(decrypt(encryptedUri));
} catch (err) {
    console.error('Decryption failed:', err.message);
}
