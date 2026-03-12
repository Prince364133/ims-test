require('dotenv').config();
const mongoose = require('mongoose');

async function run() {
    await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

    const User = require('./src/models/User');
    const Company = require('./src/models/superadmin/Company');

    const u = await User.findOne({ email: 'qa@instaura.live' }).lean();
    if (!u) {
        console.log('User not found.');
        process.exit(1);
    }

    console.log('User companyId:', u.companyId);

    const c = await Company.findById(u.companyId).lean();
    console.log('Company found:', !!c, c ? c.name : 'null');

    const allC = await Company.find({}).lean();
    console.log('All companies:', allC.map(c => ({ id: c._id, name: c.name })));

    process.exit(0);
}
run();
