const mongoose = require('mongoose');
require('dotenv').config();

const dbManager = require('./src/utils/dbManager');
const AutomationService = require('./src/services/automation.service');

async function run() {
    console.log('--- Testing Step 9: Automation System ---');

    console.log('1. Connecting to Global DB...');
    await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

    console.log('2. Finding QA Admin...');
    const Company = require('./src/models/superadmin/Company');
    const User = require('./src/models/User'); // Base user model used globally context for auth, but tenant mapping too. 

    // Auth route creates users globally
    const adminGlobal = await User.findOne({ email: 'qa@instaura.live' });
    if (!adminGlobal) {
        console.log('❌ Admin not found globally.');
        process.exit(1);
    }

    const company = await Company.findOne({});
    if (!company) {
        console.log('❌ Company not found.');
        process.exit(1);
    }
    const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);

    const TenantUser = tenantDb.model('User');
    const admin = await TenantUser.findById(adminGlobal._id);
    if (!admin) {
        console.log('❌ Admin not found in tenant DB.');
        process.exit(1);
    }

    console.log('\n3. Triggering Automation Event (Task Assigned)...');

    const params = {
        eventType: 'task_assigned',
        triggeredBy: admin._id,
        targetUser: admin._id,
        relatedItem: {
            itemModel: 'Task',
            itemId: new mongoose.Types.ObjectId()
        },
        description: 'You were assigned a test task.',
        metadata: {
            taskName: 'Verify Automation Scripts'
        }
    };

    const automationLog = await AutomationService.trigger(params, tenantDb);

    if (automationLog && automationLog.status === 'success') {
        console.log('✅ Automation log perfectly processed and set to success.');
    } else {
        console.log('❌ Automation log creation failed or was throttled.');
    }

    console.log('\n4. Verifying Smart Notification generated...');
    const Notification = tenantDb.model('Notification');
    const notif = await Notification.findOne({
        userId: admin._id,
        type: 'task_assigned'
    }).sort({ createdAt: -1 });

    if (notif) {
        console.log(`✅ notification found for user: ${notif.title}`);
    } else {
        console.log('❌ Smart Notification was not generated.');
    }

    console.log('\n5. Cleaning up Automation Test Data...');
    await tenantDb.model('AutomationLog').deleteMany({ targetUser: admin._id });
    await tenantDb.model('Notification').deleteMany({ type: 'task_assigned', user: admin._id });
    console.log('✅ Cleaned up.');

    console.log('\n--- Step 9 Complete ---');
    process.exit(0);
}

run().catch(err => {
    console.error(err);
    process.exit(1);
});
