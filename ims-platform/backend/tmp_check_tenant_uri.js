const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const crypto = require('crypto');

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI;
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
        }
    } catch (err) {
        console.error('Decrypt failed:', err.message);
        return '';
    }
}

async function checkSnapshiksha() {
    try {
        await mongoose.connect(MONGO_URI);
        const db = mongoose.connection.useDb('instaura_ims');
        const company = await db.collection('companies').findOne({ slug: 'snapshiksha' });

        if (company) {
            console.log('Company found:', company.slug);
            const decryptedUri = decrypt(company._mongoUri);
            console.log('Decrypted URI:', decryptedUri);

            if (decryptedUri) {
                // The URI doesn't have a DB name, it might default to 'test' or something else
                // Let's see if we can find the DB name from the URI or if we need to list dbs
                const tenantConn = mongoose.createConnection(decryptedUri);

                await new Promise((resolve, reject) => {
                    tenantConn.once('open', resolve);
                    tenantConn.once('error', reject);
                });

                console.log('Connected to tenant cluster');

                // List all databases in THIS cluster
                const admin = tenantConn.db.admin();
                const dbs = await admin.listDatabases();
                console.log('Databases in tenant cluster:');
                for (const dbInfo of dbs.databases) {
                    console.log(`- ${dbInfo.name}`);
                    const tDb = tenantConn.useDb(dbInfo.name);
                    const collections = await tDb.db.listCollections().toArray();
                    const collectionNames = collections.map(c => c.name);

                    if (collectionNames.includes('users')) {
                        const count = await tDb.collection('users').countDocuments({});
                        console.log(`  -> users: ${count}`);
                        if (count > 0) {
                            const users = await tDb.collection('users').find({}).toArray();
                            console.log('     Users:', users.map(u => ({ name: u.name, email: u.email, role: u.role })));
                        }
                    }
                    if (collectionNames.includes('projects')) {
                        console.log(`  -> projects: ${await tDb.collection('projects').countDocuments({})}`);
                    }
                    if (collectionNames.includes('tasks')) {
                        console.log(`  -> tasks: ${await tDb.collection('tasks').countDocuments({})}`);
                    }
                }

                await tenantConn.close();
            }
        } else {
            console.log('Company snapshiksha not found');
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
}

checkSnapshiksha();
