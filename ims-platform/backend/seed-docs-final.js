const mongoose = require('mongoose');

// Hardcoded URI from .env
const mongoUri = 'mongodb+srv://zsnapypro_db_user:364133@cluster0.7gdrptp.mongodb.net/ims_platform?retryWrites=true&w=majority&appName=Cluster0';

async function seedDocsFinal() {
    try {
        await mongoose.connect(mongoUri);
        console.log('Connected to Database');

        const DocumentPageSchema = new mongoose.Schema({
            title: String,
            slug: { type: String, unique: true },
            category: String,
            content: String,
            published: { type: Boolean, default: true },
            createdBy: mongoose.Schema.Types.ObjectId,
            updatedBy: mongoose.Schema.Types.ObjectId
        }, { timestamps: true });

        const DocumentPage = mongoose.models.DocumentPage || mongoose.model('DocumentPage', DocumentPageSchema);

        // Standard system user ID for platform-wide docs
        const systemUserId = new mongoose.Types.ObjectId('65f1aeb1e4b0c5a1a1a1a1a1');

        const docs = [
            {
                title: 'Platform Overview',
                category: 'Getting Started',
                slug: 'dashboard',
                content: `# Welcome to the Enterprise IMS Platform

The IMS (Integrated Management System) is your central hub for project tracking, workforce management, and sales automation. This platform is designed to streamline operations and provide real-time insights into your business health.

## Why use the Dashboard?
The Dashboard provides a 360-degree view of your organization. It aggregates critical data from all modules, allowing you to:
- Monitor active projects and deadlines.
- Track team attendance and availability.
- View sales forecasts and revenue trends.
- Access quick actions for common tasks.

## How to use:
1. **Modules Sidebar**: Navigate between core features like CRM, Projects, and HR using the left navigation.
2. **Global Search**: Quickly find documents, clients, or tasks using the search bar at the top.
3. **Notifications**: Stay updated on task assignments and approval requests via the bell icon.

## Benefits:
- **Centralization**: No more switching between multiple tools.
- **Data-Driven**: Make informed decisions based on real-time analytics.
- **Efficiency**: Automate repetitive workflows and reduce manual overhead.`,
                published: true
            },
            {
                title: 'Project Management',
                category: 'Projects',
                slug: 'projects',
                content: `# Project Management Suite

Efficiently manage your organization's projects from conception to completion. This module allows you to organize work, manage budgets, and track progress effectively.

## When to use:
Use this module whenever you start a new initiative—whether it's a client engagement, internal development, or an administrative project.

## Core Features:
- **Project Progress**: Real-time percentage tracking based on completed tasks.
- **Budget Tracking**: Monitor your project spending against a set budget to prevent overruns.
- **Team Collaboration**: Assign multiple members to a project and define clear ownership.
- **Milestones**: Break down large projects into manageable phases with clear deadlines.

## How to use:
1. **Create Project**: Use the "New Project" button to define the project scope, budget, and owner.
2. **Assign Team**: Add members who will be working on the project tasks.
3. **Set Deadlines**: Ensure your project has a clear start and end date for tracking.

## Benefits:
- **Accountability**: Clearly define who is responsible for different project aspects.
- **Financial Control**: Keep a close eye on budget utilization.
- **Visibility**: Stakeholders can monitor project health at a glance.`,
                published: true
            },
            {
                title: 'Task & Work Tracking',
                category: 'Projects',
                slug: 'tasks',
                content: `# Task Tracking & Assignments

Tasks are the building blocks of your projects. This module ensures that every piece of work is identified, assigned, and tracked through its lifecycle.

## Why use Task Tracking?
- To prevent work from falling through the cracks.
- To understand individual workload and bandwidth.
- To measure productivity and identify bottlenecks.

## Task Lifecycle:
1. **Not Started**: Task is defined but work hasn't begun.
2. **In Progress**: Work is currently active.
3. **Review**: Work is complete and awaiting approval.
4. **Completed**: Task is officially closed.

## Actionable Tips:
- **Prioritize**: Use the High/Critical priority flags for urgent items.
- **Sub-tasks**: Break complex tasks into smaller, actionable sub-tasks.
- **Time Tracking**: Use the built-in timer to record hours spent on each task.

## Use Case:
If a developer needs to build a new feature, a Task is created within the relevant Project, assigned to them, and moved through statuses as progress is made.`,
                published: true
            },
            {
                title: 'CRM & Lead Management',
                category: 'CRM',
                slug: 'crm-leads',
                content: `# CRM: Lead Management

Transform your sales process by centralizing your potential customer data. The Lead module is for tracking initial interests and early-stage prospects.

## What is a Lead?
A Lead is any individual or organization that has shown interest in your services but has not yet been qualified as a solid business opportunity.

## Key Features:
- **Lead Scoring**: Prioritize prospects based on their engagement level.
- **Source Tracking**: Identify which marketing channels are bringing in the most business.
- **Interaction History**: Keep a log of every call, email, and meeting.

## How to use:
1. **Capture**: Input lead details manually or via API integrations.
2. **Engage**: Use the "Activity" log to record your outreach.
3. **Convert**: Once a lead shows serious intent, "Convert" them into an Account and Contact.

## Benefits:
- **Reduced Lost Opportunities**: Ensure no prospect is ignored.
- **Sales Intelligence**: Understand why leads convert or drop off.`,
                published: true
            },
            {
                title: 'CRM: Contact Management',
                category: 'CRM',
                slug: 'crm-contacts',
                content: `# CRM: Contacts & Relationships

Maintain a detailed database of every person your organization interacts with.

## How this differs from Leads:
Contacts are verified individuals, often linked to an Account, with whom you have an established relationship.

## Best Practices:
- **Organization**: Assign every contact to an "Account" (Company).
- **History**: Log every communication to ensure continuity.
- **Grouping**: Use tags to segment contacts for marketing or updates.

## Benefits:
- **Continuity**: Anyone on your team can pick up a conversation where it left off.
- **Central Intelligence**: A single source of truth for all relationships.`,
                published: true
            },
            {
                title: 'HR & Attendance',
                category: 'HR',
                slug: 'attendance',
                content: `# HR: Attendance & Punctuality

Maintain a disciplined and transparent workforce with integrated attendance tracking. 

## Importance:
Attendance data is critical for payroll accuracy, performance reviews, and operational planning.

## How it works:
- **Check-in/Out**: Employees check-in daily to record their start and end times.
- **Shift Status**: The system automatically labels attendance as "On Time", "Late", or "Half Day" based on your company's shift windows.
- **Work Hours**: Automatically calculates daily and monthly hours for payroll processing.

## Management View:
Admins can view a heatmap of organizational attendance to identify patterns of absenteeism or consistent over-performance.`,
                published: true
            },
            {
                title: 'Leave & Absence Management',
                category: 'HR',
                slug: 'leaves',
                content: `# Leave Management System

A simplified workflow for requesting and approving time off.

## Types of Leave:
- **Sick Leave**: For health-related absences.
- **Casual Leave**: For personal reasons or short-term time off.
- **Annual Leave**: Earned vacation days.
- **Emergency Leave**: For unforeseen critical situations.

## Workflow:
1. **Request**: Employee submits a leave request with dates and reason.
2. **Notification**: The manager receives an instant alert for approval.
3. **Approval**: Manager reviews the request against the team's calendar and approves or rejects.
4. **Sync**: Approved leave automatically updates the Attendance record for those dates.`,
                published: true
            },
            {
                title: 'Finance & Invoicing',
                category: 'Finance',
                slug: 'finance-invoices',
                content: `# Finance: Invoicing & Revenue

Manage your company's revenue stream with a professional invoicing system.

## Core Capabilities:
- **Professional Templates**: Generate branded PDFs for your clients.
- **Status Tracking**: Monitor which invoices are "Draft", "Sent", "Paid", or "Overdue".
- **Dynamic Items**: Add services, products, and custom taxes with automatic calculation.
- **Partial Payments**: Record multiple installments against a single invoice.`,
                published: true
            },
            {
                title: 'Expense Monitoring',
                category: 'Finance',
                slug: 'finance-expenses',
                content: `# Expense Monitoring

Keep your organization's spending in check with categorized expense logging.

## Categories:
- **Travel**: Commuting, flights, and accommodation.
- **Office Supplies**: Stationery, furniture, and hardware.
- **Subscriptions**: Software licenses and recurring services.
- **Utilities**: Electricity, water, and internet.`,
                published: true
            },
            {
                title: 'AI Insights & Tools',
                category: 'Security',
                slug: 'ai-tools',
                content: `# Integrated AI Features

Our platform leverages advanced AI to provide predictive insights and content automation.

## Available Features:
- **Sales Forecasting**: AI analyzes your CRM pipeline to predict future revenue.
- **Content Generation**: Use AI to draft project descriptions or email outreach.
- **Insights**: Get automated summaries of long project discussion threads or meeting logs.
- **Smart Suggestions**: AI suggests the best person for a task based on previous completion patterns.`,
                published: true
            }
        ];

        for (const doc of docs) {
            const existing = await DocumentPage.findOne({ slug: doc.slug });
            if (existing) {
                await DocumentPage.findByIdAndUpdate(existing._id, { ...doc, updatedBy: systemUserId });
                console.log(`Updated: ${doc.title}`);
            } else {
                await DocumentPage.create({ ...doc, createdBy: systemUserId });
                console.log(`Created: ${doc.title}`);
            }
        }

        console.log('Documentation seeding complete!');
        process.exit(0);
    } catch (err) {
        console.error('Seeding failed:', err);
        process.exit(1);
    }
}

seedDocsFinal();
