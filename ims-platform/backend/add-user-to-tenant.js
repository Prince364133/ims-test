const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const tenantUri = 'mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/test?retryWrites=true&w=majority';

async function addUser() {
    const client = new MongoClient(tenantUri);
    try {
        await client.connect();
        const db = client.db('test');

        const email = 'snapshiksha@gmail.com';
        const password = '364133';
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = {
            name: 'Snap Shiksha Admin',
            email: email,
            password: hashedPassword,
            roles: ['admin'],
            isActive: true,
            isFirstLogin: false,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await db.collection('users').updateOne(
            { email: email },
            { $set: user },
            { upsert: true }
        );

        console.log(`User ${email} created/updated in tenant DB. Result:`, result);
    } catch (err) {
        console.error('Error adding user:', err.message);
    } finally {
        await client.close();
    }
}

addUser();
