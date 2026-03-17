'use strict';

/**
 * Employee Dashboard Controller
 * Returns only data relevant to the currently logged-in employee.
 */

exports.getDashboardStats = async (req, res) => {
    try {
        const tenantDb = req.tenantDb;
        const userId = req.user._id;

        const Task = tenantDb.model('Task');
        const Project = tenantDb.model('Project');
        const Attendance = tenantDb.model('Attendance');
        const Leave = tenantDb.model('Leave');
        const User = tenantDb.model('User');
        const Holiday = tenantDb.model('Holiday');

        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

        // Run all queries in parallel for speed
        const [
            myTasks,
            myProjects,
            todayAttendance,
            activeLeaves,
            profileUser,
            upcomingHolidays,
            monthAttendance,
            allMyLeaves,
        ] = await Promise.all([
            // My tasks
            Task.find({ assigneeId: userId }).sort({ dueDate: 1 }).limit(20).lean(),

            // Projects I am a member of (no limit for stats)
            Project.find({ memberIds: userId, status: { $ne: 'cancelled' } }).sort({ updatedAt: -1 }).lean(),

            // Today's attendance record
            Attendance.findOne({
                employeeId: userId,
                date: todayStr
            }).lean(),

            // Approved/pending leaves in the future
            Leave.find({
                employeeId: userId,
                status: { $in: ['approved', 'pending'] },
                startDate: { $gte: todayStr }
            }).sort({ startDate: 1 }).limit(5).lean().catch(() => []),

            // My profile (for leave balance & performance score)
            User.findById(userId).select('leaveBalance performanceScore name role department position apiKeyEnabled').lean(),

            // Upcoming holidays
            Holiday.find({
                date: { $gte: todayStr }
            }).sort({ date: 1 }).limit(5).lean().catch(() => []),

            // Attendance for current month
            Attendance.find({
                employeeId: userId,
                date: { $gte: monthStartStr, $lte: todayStr }
            }).lean().catch(() => []),

            // All my leaves for stats
            Leave.find({
                employeeId: userId,
            }).lean().catch(() => []),
        ]);

        const pendingTasks = myTasks.filter(t => t.status !== 'done');
        const completedTasks = myTasks.filter(t => t.status === 'done');
        const overdueTasks = pendingTasks.filter(t => t.dueDate && new Date(t.dueDate) < now);

        const activeProjects = myProjects.filter(p => p.status === 'in_progress' || p.status === 'active');

        // Add role to each project
        const projectsWithRoles = myProjects.map(p => ({
            ...p,
            role: p.ownerId && p.ownerId.toString() === userId.toString() ? 'Owner' : 'Member'
        }));

        // Attendance Stats
        const attStats = {
            present: monthAttendance.filter(a => a.status === 'present').length,
            late: monthAttendance.filter(a => a.status === 'late').length,
            absent: monthAttendance.filter(a => a.status === 'absent').length,
            halfDay: monthAttendance.filter(a => a.status === 'half_day').length,
            totalDays: monthAttendance.length
        };

        // Leave Stats
        const leaveStats = {
            used: allMyLeaves.filter(l => l.status === 'approved').reduce((acc, curr) => acc + (curr.days || 1), 0),
            pending: allMyLeaves.filter(l => l.status === 'pending').length,
            balance: profileUser?.leaveBalance || 0,
            upcoming: activeLeaves,
        };

        return res.json({
            tasks: {
                total: myTasks.length,
                pending: pendingTasks.length,
                completed: completedTasks.length,
                overdue: overdueTasks.length,
                list: pendingTasks.slice(0, 8),
            },
            projects: {
                total: myProjects.length,
                active: activeProjects.length,
                list: projectsWithRoles.slice(0, 6),
            },
            attendance: {
                today: todayAttendance || null,
                status: todayAttendance?.status || 'not_checked_in',
                stats: attStats,
            },
            leaves: leaveStats,
            holidays: upcomingHolidays,
            performanceScore: profileUser?.performanceScore ?? 100,
            profile: {
                name: profileUser?.name,
                role: profileUser?.role,
                department: profileUser?.department,
                position: profileUser?.position,
                apiKeyEnabled: profileUser?.apiKeyEnabled || false,
            }
        });
    } catch (error) {
        console.error('Employee dashboard error:', error);
        res.status(500).json({ error: 'Failed to load employee dashboard' });
    }
};
