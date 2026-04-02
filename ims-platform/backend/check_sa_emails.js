const mongoose = require('mongoose');
const SuperAdmin = require('./src/models/superadmin/SuperAdmin');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function check() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const admins = await SuperAdmin.find({});
    console.log("SUPERADMINS:");
    admins.forEach(a => {
      console.log(`- Email: ${a.email}`);
      console.log(`- Password Hash: ${a.passwordHash}`);
    });
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();
