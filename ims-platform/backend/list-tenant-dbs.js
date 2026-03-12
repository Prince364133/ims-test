const { MongoClient } = require('mongodb');

const tenantUri = 'mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/?retryWrites=true&w=majority';

async function listDbs() {
    const client = new MongoClient(tenantUri);
    try {
        await client.connect();
        const dbs = await client.db().admin().listDatabases();
        console.log('Databases on tenant cluster:');
        dbs.databases.forEach(db => console.log(` - ${db.name}`));

        for (const dbInfo of dbs.databases) {
            const db = client.db(dbInfo.name);
            const collections = await db.listCollections().toArray();
            console.log(`Database: ${dbInfo.name}, Collections: ${collections.map(c => c.name).join(', ')}`);
        }
    } catch (err) {
        console.error('Error listing databases:', err.message);
    } finally {
        await client.close();
    }
}

listDbs();
