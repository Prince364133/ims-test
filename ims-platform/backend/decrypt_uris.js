'use strict';
require('dotenv').config();
const crypto = require('crypto');

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);
const IV_LENGTH = 16;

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
        console.error('Decryption failed for:', text, err.message);
        return '';
    }
}

const uris = [
    "aa68d264d2cfa5301a1af5c77cd90a90:576a6aace204f0f83a952e29d403c8a845c6ba4359bf51974dcc1f509a2df82e002373185c55e5748aafa9fdb1db5639213158c292aedebdbeaa99ef4e7a2ecb145e1d057019b07dac8a3fe9e66ac520d7dc78c6f4a230de555f12befa:0672a5b911fbc0c35784f7215c69c4b2",
    "f3400b814eb97f904ef609639b83a8a2:5e7dd95a4a61c09485fee3892625dd6130e773a86aa9bc554ad5b351bd6a59cc6aca2a470f740cbab0683516bfa598851646f0ec54186b0919e53eccaeb6c6edcbcdd8e5f5a35cad76a8ed926270b1d8f6209e28f051681333b6917ff43e0db4:e0ffb65ee8659af81f9c616fe5d25259",
    "cb65650c533d17d165edacd8652e41df:6a6c3c5a7fadf38606eba82fa539dbed784d6e6f76bd966380c18f4d8d8d03a46c481f17d069eb597ea1ed204df344cb6ebfc300aa0ff3996831c6a615ecec4cde1c626dd1d3950de0f519fb2c0dbf93784cd30ea15d9e67ab5bff1fe0ab9238:72aed2fae1882b8e12d1f23076d4243b"
];

uris.forEach((uri, i) => {
    console.log(`URI ${i}:`, decrypt(uri));
});
