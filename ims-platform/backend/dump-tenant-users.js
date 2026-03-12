const { MongoClient } = require('mongodb');

const tenantUri = 'mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/test?retryWrites=true&w=majority';

async function dumpUsers() {
    const client = new MongoClient(tenantUri);
    try {
        await client.connect();
        const db = client.db('test');
        const users = await db.collection('users').find({}).toArray();
        console.log('Users in tenant DB (test):');
        users.forEach(u => {
            console.log(` - Email: ${u.email}, Roles: ${JSON.stringify(u.roles)}, Name: ${u.name}`);
        });
    } catch (err) {
        console.error('Error dumping users:', err.message);
    } finally {
        await client.close();
    }
}

dumpUsers();
