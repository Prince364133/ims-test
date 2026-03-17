'use strict';

const cron = require('node-cron');
const AutomationService = require('./automation.service');
const AnalyticsService = require('./analytics.service');
const AIAutomationService = require('./ai-automation.service');
const SalesRuleEngine = require('./sales-rule-engine.service');
const Company = require('../models/superadmin/Company');
const dbManager = require('../utils/dbManager');

/**
 * Cron Service - Handles all scheduled tasks across all tenants
 * Multi-tenant aware: Iterates over all active companies and runs logic for each.
 */
class CronService {
    init() {
        console.info('Initializing Multi-Tenant Cron Service...');

        // 1. Every Hour: Check for approaching deadlines (Projects & Tasks)
        cron.schedule('0 * * * *', () => this.runForAllTenants(this.checkDeadlines));

        // 1b. Every Hour: Check for overdue tasks
        cron.schedule('0 * * * *', () => this.runForAllTenants(this.checkOverdueTasks));

        // 2. Daily at 23:55: Mark Absences
        cron.schedule('55 23 * * *', () => this.runForAllTenants(this.dailyAttendanceCheck));

        // 3. 1st of every month at 00:05: Generate Salaries
        cron.schedule('5 0 1 * *', () => this.runForAllTenants(this.monthlySalaryGeneration));

        // 4. Every 15 minutes: Check for upcoming meetings
        cron.schedule('*/15 * * * *', () => this.runForAllTenants(this.meetingReminders));

        // 5. Daily at 01:00: Run AI Risk Analysis
        cron.schedule('0 1 * * *', () => this.runForAllTenants(this.runProjectRiskAnalysis));

        // 6. Daily at 10:30: Check for late attendance
        cron.schedule('30 10 * * *', () => this.runForAllTenants(this.lateAttendanceCheck));

        // 7. 1st of every month at 01:00: Attendance Pattern Analysis
        cron.schedule('0 1 1 * *', () => this.runForAllTenants(this.monthlyAttendancePatternCheck));

        // 8. Daily at 02:00: Run Sales CRM Stagnation Checks
        cron.schedule('0 2 * * *', () => this.runForAllTenants(this.dailySalesStagnationCheck));

        // 9. Daily at 03:00: Run Data Cleanup (Logs > 30 days)
        cron.schedule('0 3 * * *', () => this.runForAllTenants(this.dataCleanup));

        // 10. Every Hour: Auto Check-out for users who forgot to clock out
        cron.schedule('0 * * * *', () => this.runForAllTenants(this.autoCheckOutWorker));

        console.info('Multi-Tenant Cron Jobs Scheduled Successfully.');
    }

    /**
     * Helper to run a task for all connected tenants
     */
    async runForAllTenants(taskFn) {
        try {
            const companies = await Company.find({ databaseConfigured: true, status: 'active' });
            for (const company of companies) {
                try {
                    const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
                    // Pass tenantDb and company to the task function
                    await taskFn.call(this, tenantDb, company);
                } catch (err) {
                    console.error(`[CronService] Failed for tenant ${company.name} (${company._id}):`, err.message);
                }
            }
        } catch (err) {
            console.error('[CronService] Failed to fetch companies:', err.message);
        }
    }

    async checkDeadlines(tenantDb) {
        const Project = tenantDb.model('Project');
        const Task = tenantDb.model('Task');

        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);

        // Project Deadlines
        const projects = await Project.find({
            dueDate: { $lte: tomorrow, $gt: new Date() },
            status: { $ne: 'Completed' }
        });

        for (const project of projects) {
            for (const memberId of project.memberIds) {
                await AutomationService.trigger({
                    eventType: 'project_deadline',
                    targetUser: memberId,
                    relatedItem: { itemId: project._id, itemModel: 'Project' },
                    description: `Deadline approaching for project: ${project.name}`,
                    metadata: { projectName: project.name, dueDate: project.dueDate }
                }, tenantDb);
            }
        }

        // Task Deadlines
        const tasks = await Task.find({
            dueDate: { $lte: tomorrow, $gt: new Date() },
            status: { $ne: 'Completed' }
        });

        for (const task of tasks) {
            if (task.assigneeId) {
                await AutomationService.trigger({
                    eventType: 'task_reminder',
                    targetUser: task.assigneeId,
                    relatedItem: { itemId: task._id, itemModel: 'Task' },
                    description: `Task "${task.title}" is due soon.`,
                    metadata: { taskName: task.title, dueDate: task.dueDate }
                }, tenantDb);
            }

            if (AnalyticsService.shouldEscalateTask(task)) {
                await AutomationService.trigger({
                    eventType: 'task_escalated',
                    targetUser: task.assigneeId,
                    relatedItem: { itemId: task._id, itemModel: 'Task' },
                    description: `URGENT: Task "${task.title}" is past due and has been escalated.`,
                    metadata: { taskName: task.title, status: 'overdue' }
                }, tenantDb);
            }
        }
    }

    async checkOverdueTasks(tenantDb, company) {
        const Task = tenantDb.model('Task');
        const User = tenantDb.model('User');
        const { sendTaskOverdueEmail } = require('./email.service');
        const now = new Date();

        // Find tasks that are past their due date, not done, and where we haven't already sent an overdue alert (we use a flag to prevent spamming to be added if needed, but for now we reduce performance score once by checking a custom property or just doing it if we want to add a flag)
        // Wait, to not deduct continuously every hour, we should mark the task as 'overdue_notified'.
        // Let's rely on adding a boolean flag 'isOverdueNotified' dynamically or modifying the task.
        const overdueTasks = await Task.find({
            dueDate: { $lt: now },
            status: { $ne: 'done' },
            isOverdueNotified: { $ne: true }
        });

        for (const task of overdueTasks) {
            if (task.assigneeId) {
                const assignee = await User.findById(task.assigneeId);
                if (assignee) {
                    // Reduce performance score (minimum 0)
                    assignee.performanceScore = Math.max(0, (assignee.performanceScore || 100) - 1);
                    await assignee.save();

                    // Send Email
                    const taskUrl = `${process.env.CLIENT_URL || company.websiteUrl}/dashboard/tasks`;
                    await sendTaskOverdueEmail(
                        assignee.email,
                        assignee.name,
                        task.title,
                        task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Unknown',
                        taskUrl,
                        tenantDb
                    );

                    // Send App Notification
                    await AutomationService.trigger({
                        eventType: 'task_overdue',
                        targetUser: assignee._id,
                        relatedItem: { itemId: task._id, itemModel: 'Task' },
                        description: `Task "${task.title}" is overdue. 1 point deducted from performance score.`,
                        metadata: { taskName: task.title, dueDate: task.dueDate }
                    }, tenantDb);
                }
            }

            // Mark as notified to prevent hourly deduction for the exact same task
            task.isOverdueNotified = true;
            await task.save();
        }
    }

    async dailyAttendanceCheck(tenantDb) {
        const User = tenantDb.model('User');
        const Attendance = tenantDb.model('Attendance');

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const employees = await User.find({ role: 'employee', status: 'active' });
        for (const emp of employees) {
            const attendance = await Attendance.findOne({
                user: emp._id,
                date: { $gte: today }
            });

            if (!attendance) {
                await Attendance.create({
                    user: emp._id,
                    date: today,
                    status: 'absent'
                });

                await AutomationService.trigger({
                    eventType: 'attendance_absence',
                    targetUser: emp._id,
                    description: `You were marked absent for ${today.toDateString()}.`,
                    metadata: { date: today }
                }, tenantDb);
            }
        }
    }

    async monthlySalaryGeneration(tenantDb) {
        const today = new Date();
        const Settings = tenantDb.model('Settings');
        const User = tenantDb.model('User');
        const Attendance = tenantDb.model('Attendance');
        const Salary = tenantDb.model('Salary');

        const settings = await Settings.findOne() || {};
        const releaseDate = settings.salaryReleaseDate || 1;
        if (today.getDate() !== releaseDate) return;

        const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59);
        const monthName = lastMonth.toLocaleString('default', { month: 'long', year: 'numeric' });

        const employees = await User.find({ role: 'employee', status: 'active' });

        for (const emp of employees) {
            const existing = await Salary.findOne({ employeeId: emp._id, month: monthName });
            if (existing) continue;

            const absences = await Attendance.countDocuments({
                user: emp._id,
                date: { $gte: lastMonth, $lte: endOfLastMonth },
                status: 'absent'
            });

            const baseSalary = emp.salary || 0;
            const netSalary = AnalyticsService.calculateNetSalary(baseSalary, 22, absences, 0, 0, 0);

            const salary = await Salary.create({
                employeeId: emp._id,
                month: monthName,
                baseSalary,
                netSalary,
                status: 'pending'
            });

            const admins = await User.find({ role: 'admin' }).select('_id');
            for (const admin of admins) {
                await AutomationService.trigger({
                    eventType: 'salary_generated',
                    targetUser: admin._id,
                    relatedItem: { itemId: salary._id, itemModel: 'Salary' },
                    description: `Salary draft for ${emp.name} (${monthName}) is ready for review.`,
                    metadata: { month: monthName, employeeName: emp.name }
                }, tenantDb);
            }
        }
    }

    async meetingReminders(tenantDb) {
        const CalendarEvent = tenantDb.model('CalendarEvent');
        const now = new Date();
        const in30Mins = new Date(now.getTime() + 30 * 60 * 1000);

        const upcoming = await CalendarEvent.find({
            startTime: { $gte: now, $lte: in30Mins },
            remindersSent: { $ne: true }
        });

        for (const event of upcoming) {
            for (const participant of event.participants) {
                await AutomationService.trigger({
                    eventType: 'meeting_reminder',
                    targetUser: participant.userId,
                    relatedItem: { itemId: event._id, itemModel: 'CalendarEvent' },
                    description: `Reminder: Meeting "${event.title}" starts at ${new Date(event.startTime).toLocaleTimeString()}`,
                    metadata: { title: event.title, startTime: event.startTime, roomId: event.roomId }
                }, tenantDb);
            }
            event.remindersSent = true;
            await event.save();
        }
    }

    async runProjectRiskAnalysis(tenantDb) {
        const Project = tenantDb.model('Project');
        const Task = tenantDb.model('Task');
        const Settings = tenantDb.model('Settings');

        const activeProjects = await Project.find({ status: { $in: ['in_progress', 'on_hold'] } });
        const settings = await Settings.findOne() || {};

        for (const project of activeProjects) {
            const tasks = await Task.find({ projectId: project._id }).select('title status dueDate').lean();
            if (tasks.length === 0) continue;

            const aiResult = await AIAutomationService.predictProjectRisk(tasks, settings);

            if (aiResult.risk === 'High') {
                const admins = await tenantDb.model('User').find({ role: 'admin' }).select('_id');
                for (const admin of admins) {
                    await AutomationService.trigger({
                        eventType: 'project_risk_alert',
                        targetUser: admin._id,
                        relatedItem: { itemId: project._id, itemModel: 'Project' },
                        description: `High risk detected for project "${project.name}": ${aiResult.reason}`,
                        metadata: { projectName: project.name, risk: aiResult.risk, reason: aiResult.reason }
                    }, tenantDb);
                }
            }
        }
    }

    async lateAttendanceCheck(tenantDb) {
        const User = tenantDb.model('User');
        const Attendance = tenantDb.model('Attendance');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const employees = await User.find({ role: 'employee', status: 'active' });
        for (const emp of employees) {
            const attendance = await Attendance.findOne({ user: emp._id, date: { $gte: today } });
            if (!attendance) {
                await AutomationService.trigger({
                    eventType: 'attendance_late',
                    targetUser: emp._id,
                    description: `Reminder: You haven't checked in for today yet.`,
                    metadata: { currentTime: new Date().toLocaleTimeString() }
                }, tenantDb);
            }
        }
    }

    async monthlyAttendancePatternCheck(tenantDb) {
        const User = tenantDb.model('User');
        const Attendance = tenantDb.model('Attendance');
        const firstDayOfMonth = new Date();
        firstDayOfMonth.setDate(1);
        firstDayOfMonth.setHours(0, 0, 0, 0);

        const employees = await User.find({ role: 'employee', status: 'active' });
        for (const emp of employees) {
            const lateCount = await Attendance.countDocuments({
                user: emp._id,
                date: { $gte: firstDayOfMonth },
                status: 'late'
            });

            if (AnalyticsService.isAttendanceIssue(lateCount)) {
                const admins = await User.find({ role: 'admin' }).select('_id');
                for (const admin of admins) {
                    await AutomationService.trigger({
                        eventType: 'attendance_alert',
                        targetUser: admin._id,
                        description: `Attendance Alert: Employee ${emp.name} has ${lateCount} late entries this month.`,
                        metadata: { employeeName: emp.name, lateCount }
                    }, tenantDb);
                }
            }
        }
    }

    async dailySalesStagnationCheck(tenantDb) {
        try {
            await SalesRuleEngine.runDailyStagnationCheck(tenantDb);
        } catch (err) {
            console.error('[SalesRuleEngine Error]', err);
        }
    }

    async dataCleanup(tenantDb) {
        const AutomationLog = tenantDb.model('AutomationLog');
        const Notification = tenantDb.model('Notification');

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        try {
            await AutomationLog.deleteMany({ timestamp: { $lt: thirtyDaysAgo } });
            await Notification.deleteMany({ createdAt: { $lt: thirtyDaysAgo } });
        } catch (err) {
            console.error('[DataCleanup] Error:', err.message);
        }
    }

    async autoCheckOutWorker(tenantDb, company) {
        const Attendance = tenantDb.model('Attendance');
        const CompanyConfig = tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne().lean() || {};
        const standardEnd = config.standardEndTime || '18:00';
        
        const now = new Date();
        const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        // Only run if current time is >= standardEnd
        if (currentTime < standardEnd) return;

        const todayStr = now.toISOString().split('T')[0];
        
        // Find all attendance records for today that have a checkIn but NO checkOut
        const pending = await Attendance.find({
            date: todayStr,
            checkIn: { $ne: '' },
            checkOut: ''
        });

        for (const record of pending) {
            const [h1, m1] = record.checkIn.split(':').map(Number);
            const [h2, m2] = standardEnd.split(':').map(Number);
            const exitStatus = (actualTotal < standardTotal) ? 'early_exit' : 'on_time';

            record.checkOut = standardEnd;
            record.workHours = workHours;
            // Only update shiftStatus if it was on_time/before_start to include early_exit
            if (record.shiftStatus !== 'late' && exitStatus === 'early_exit') {
                record.shiftStatus = 'early_exit';
            }
            record.notes = (record.notes || '') + ' [Auto Checked Out by system]';
            await record.save();
        }
    }
}

module.exports = new CronService();
