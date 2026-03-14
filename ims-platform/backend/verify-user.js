const mongoose = require('mongoose');

const tenantUri = 'mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/?retryWrites=true&w=majority';
// Assuming database name might be 'instaura' or 'test' or 'instaura_ims'
const dbNames = ['instaura', 'test', 'instaura_ims', 'ims_platform'];

async function verify() {
    for (const dbName of dbNames) {
        console.log(`Checking database: ${dbName}...`);
        const uri = `mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/${dbName}?retryWrites=true&w=majority`;
        try {
            const conn = await mongoose.createConnection(uri, {
                serverSelectionTimeoutMS: 5000
            }).asPromise();

            const User = conn.model('User', new mongoose.Schema({ email: String, roles: [String] }));
            const user = await User.findOne({ email: 'snapshiksha@gmail.com' });

            if (user) {
                console.log(`FOUND user in ${dbName}:`, user);
                await conn.close();
                process.exit(0);
            }
            await conn.close();
        } catch (err) {
            console.error(`Error checking ${dbName}:`, err.message);
        }
    }
    console.log('User NOT FOUND in any of the presumed databases.');
    process.exit(1);
}

verify();
