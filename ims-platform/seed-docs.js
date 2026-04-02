const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

dotenv.config({ path: path.join(__dirname, 'backend', '.env') });

const DocumentPage = require('./backend/src/models/DocumentPage');

const SEED_DOCS = [
    {
        title: 'Getting Started with Your Workspace',
        slug: 'getting-started-workspace',
        category: 'Onboarding',
        content: `
# Welcome to Your New Workspace!

Getting started is easy. Follow these simple steps to set up your environment:

1. **Invite your team**: Navigate to the Settings \u003e Users tab and send invitations.
2. **Configure billing**: Ensure your subscription Plan is tailored to your company needs.
3. **Customize modules**: Enable or disable HR, CRM, and Project modules from the Platform Settings.

If you encounter any issues, please contact our global support team.
`,
        published: true
    },
    {
        title: 'Managing Roles and Permissions',
        slug: 'managing-roles-permissions',
        category: 'Security',
        content: `
# Roles and Permissions Guide

Our platform utilizes strict Role-Based Access Control (RBAC) to ensure your data remains secure. 

### Default Roles
- **Admin**: Full access to all platform settings, billing, and user management.
- **HR**: Access to leaves, attendance, and employee data.
- **Employee**: Standard access strictly limited to their own projects, tasks, and profile.

To customize these roles, navigate to **Settings \u003e Roles** and define custom granular permissions.
`,
        published: true
    },
    {
        title: 'How to Resolve Database Reconnection Errors',
        slug: 'resolve-db-reconnection',
        category: 'Troubleshooting',
        content: `
# Database Troubleshooting

Occasionally, your local ISP or internal network might drop the connection to the cloud database.

### Quick Fixes
1. Refresh the application page.
2. Ensure you are not operating behind a strict corporate firewall that blocks \`mongodb+srv\` ports (TCP 27017).
3. If the error persists, check the global **Platform Status** page to see if there is ongoing maintenance.
`,
        published: true
    }
];

async function seed() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to System DB.');

        // Delete existing docs (if any) or just add if there are 0 
        const count = await DocumentPage.countDocuments();
        if (count === 0) {
            console.log('No documents found. Seeding default Help & Support documentation...');
            const sysAdmin = await mongoose.connection.db.collection('users').findOne({}); // Arbitrary System ID mapping if required, or null.
            const docsWithSystemCreator = SEED_DOCS.map(doc =› ({
                ...doc,
                createdBy: sysAdmin ? sysAdmin._id : new mongoose.Types.ObjectId()
            }));

            await DocumentPage.insertMany(docsWithSystemCreator);
            console.log('Successfully seeded default documentation!');
        } else {
            console.log(\`Database already contains \${count} documents. Skipping seed.\`);
        }

    } catch (error) {
        console.error('Seed Error:', error);
    } finally {
        await mongoose.disconnect();
    }
}

seed();
