
const mongoose = require('mongoose');
require('dotenv').config();

const docSchema = new mongoose.Schema({
    title: { type: String, required: true },
    content: { type: String, required: true },
    category: { type: String, required: true },
    tags: [String],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isPublished: { type: Boolean, default: true },
    lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

async function seedDocs() {
    const MONGO_URI = process.env.MONGO_URI;
    const DB_NAME = 'test'; // Using 'test' as it seems to be the active tenant DB in dev
    const USER_ID = '69b07db94bf094344438cda2'; // QA Admin ID from 'test' database

    try {
        await mongoose.connect(MONGO_URI.replace('/instaura_ims', '/' + DB_NAME));
        console.log('✅ Connected to MongoDB for seeding');

        const DocumentPage = mongoose.model('DocumentPage', docSchema);

        // Clear existing docs
        await DocumentPage.deleteMany({});
        console.log('🗑️ Cleared existing documents');

        const docs = [
            // HR Module
            {
                title: "Attendance & Punctuality Policy",
                category: "Human Resources",
                tags: ["hr", "policy", "attendance"],
                content: "# Attendance & Punctuality Policy\n\n## 1. Overview\nReliability and punctuality are essential for our business operations. This policy outlines the expectations for employee attendance.\n\n## 2. Work Hours\nStandard working hours are 9:00 AM to 6:00 PM, Monday through Friday. Employees are expected to be at their workstations and ready to work by 9:00 AM.\n\n## 3. Reporting Absence\nIf you are unable to report to work, you must notify your manager at least 1 hour before your shift starts via the IMS Mobile App or internal Slack.\n\n## 4. Disciplinary Action\nExcessive tardiness or unexcused absences may lead to disciplinary action, up to and including termination.",
                createdBy: USER_ID
            },
            {
                title: "Employee Leave Management Guide",
                category: "Human Resources",
                tags: ["hr", "leaves", "vacation"],
                content: "# Employee Leave Management Guide\n\n## 1. Types of Leaves\n- **Annual Leave:** 15 days per year.\n- **Sick Leave:** 10 days per year.\n- **Maternity/Paternity Leave:** As per local labor laws.\n\n## 2. Requesting Leave\nAll leave requests must be submitted through the IMS Dashboard under `HR > Leaves`. \n\n### Approval Process:\n1. Submit request.\n2. Manager receives notification.\n3. Manager approves or rejects based on project load.\n4. HR finalizes the entry.",
                createdBy: USER_ID
            },
            // CRM Module
            {
                title: "Lead Scoring Framework",
                category: "Sales & CRM",
                tags: ["crm", "sales", "leads"],
                content: "# Lead Scoring Framework\n\n## Purpose\nTo efficiently prioritize sales efforts based on the likelihood of conversion.\n\n## Criteria\n1. **Demographics (30%):** Industry fit, Company size.\n2. **Engagement (40%):** Website visits, Email opens, Document downloads.\n3. **BANT (30%):** Budget, Authority, Need, Timeline.\n\n## Score Ranges\n- **0-39:** Cold (Nurture)\n- **40-69:** Warm (Sales follow-up)\n- **70-100:** Hot (Immediate Action)",
                createdBy: USER_ID
            },
            {
                title: "CRM Contact Management Best Practices",
                category: "Sales & CRM",
                tags: ["crm", "contacts", "data-entry"],
                content: "# CRM Contact Management Best Practices\n\n## 1. Complete Profiles\nAlways ensure that every contact has a Name, Email, Phone Number, and Company associated.\n\n## 2. Interaction Logs\nLog every call, meeting, and significant email exchange. This provides context for teammates.\n\n## 3. Regular Clean-up\nQuarterly reviews of secondary contacts to merge duplicates or archive inactive records.",
                createdBy: USER_ID
            },
            // Finance Module
            {
                title: "Invoice Generation & Billing Cycle",
                category: "Finance",
                tags: ["finance", "invoices", "billing"],
                content: "# Invoice Generation & Billing Cycle\n\n## 1. Creating an Invoice\nNavigate to `Finance > Invoices > New Invoice`. Select the Client and add line items for products/services.\n\n## 2. Payment Terms\nStandard terms are Net-30. Invoices sent on the 1st of the month are due on the 30th.\n\n## 3. Reminders\nAutomated reminders are sent:\n- 5 days before due date.\n- On the due date.\n- 7 days past due (Overdue).",
                createdBy: USER_ID
            },
            {
                title: "Expense Reimbursement Policy",
                category: "Finance",
                tags: ["finance", "expenses", "reimbursement"],
                content: "# Expense Reimbursement Policy\n\n## Scope\nCovers travel, meals with clients, and authorized software subscriptions.\n\n## Submission\nSubmit receipts via the `Finance > Expenses` module within 15 days of the transaction.\n\n## Approval\nExpenses under $100 are auto-approved for managers. Over $100 requires Finance Controller approval.",
                createdBy: USER_ID
            },
            // Projects Module
            {
                title: "Project Milestone Tracking",
                category: "Operations",
                tags: ["projects", "milestones", "ops"],
                content: "# Project Milestone Tracking\n\n## Definition\nMilestones represent significant points or goals in the project timeline.\n\n## How to Set\nIn the Project view, go to the `Milestones` tab. Each milestone must have a clear deliverable and a target date.\n\n## Statuses\n- **Planned:** Not yet started.\n- **In Progress:** Work started.\n- **Completed:** Deliverable accepted.\n- **Delayed:** Past target date.",
                createdBy: USER_ID
            },
            {
                title: "Time Logging & Billable Hours",
                category: "Operations",
                tags: ["projects", "timelogs", "billing"],
                content: "# Time Logging & Billable Hours\n\n## 1. Daily Logging\nAll consultants must log their hours daily. Accurate logging is critical for client billing.\n\n## 2. Description Format\n`[Module] - [Action] - [Result]`. Example: `[CRM] - Refactored API - Improved response time by 20%`.\n\n## 3. Compliance\nManagers review time logs every Friday. Missing logs will trigger a notification.",
                createdBy: USER_ID
            }
        ];

        await DocumentPage.insertMany(docs);
        console.log('🚀 Successfully seeded 8 high-quality documents!');

        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
}

seedDocs();
