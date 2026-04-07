// 1. Removed direct model imports to enforce strict tenant isolation
const { format, startOfMonth, endOfMonth } = require('../utils/dateHelpers');

exports.getDashboard = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        const Project = req.tenantDb.model('Project');
        const Task = req.tenantDb.model('Task');
        const Attendance = req.tenantDb.model('Attendance');
        const Salary = req.tenantDb.model('Salary');
        const Client = req.tenantDb.model('Client');

        const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
        const thisMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

        // Last month date range for project comparison
        const lastMonthStart = new Date();
        lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
        lastMonthStart.setDate(1);
        lastMonthStart.setHours(0, 0, 0, 0);
        const lastMonthEnd = new Date(lastMonthStart);
        lastMonthEnd.setMonth(lastMonthEnd.getMonth() + 1);
        lastMonthEnd.setDate(0);
        lastMonthEnd.setHours(23, 59, 59, 999);

        const [
            totalEmployees, activeEmployees,
            totalProjects, activeProjects,
            totalTasks, pendingTasks,
            todayAttendance, totalClients,
            pendingSalaries, prevMonthActive,
        ] = await Promise.all([
            User.countDocuments({ role: 'employee' }),
            User.countDocuments({ role: 'employee', isActive: true }),
            Project.countDocuments({}),
            Project.countDocuments({ status: 'in_progress' }),
            Task.countDocuments({}),
            Task.countDocuments({ status: { $in: ['todo', 'in_progress'] } }),
            Attendance.countDocuments({ 
                date: today, 
                status: { $in: ['present', 'late', 'work_from_home', 'half_day'] } 
            }),
            Client.countDocuments({}),
            Salary.countDocuments({ month: thisMonth, status: 'pending' }),
            Project.countDocuments({ status: 'in_progress', updatedAt: { $gte: lastMonthStart, $lte: lastMonthEnd } }),
        ]);

        // Attendance rate for today
        const attendanceRate = totalEmployees > 0
            ? Math.round((todayAttendance / activeEmployees) * 100)
            : 0;

        res.json({
            employees: { total: totalEmployees, active: activeEmployees },
            projects: { total: totalProjects, active: activeProjects, prevMonthActive },
            tasks: { total: totalTasks, pending: pendingTasks },
            attendance: { today: todayAttendance, rate: attendanceRate },
            clients: { total: totalClients },
            salary: { pendingThisMonth: pendingSalaries },
        });
    } catch (err) { next(err); }
};

exports.getAttendanceReport = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const { month } = req.query;
        if (!month) return res.status(400).json({ error: 'month param required (YYYY-MM)' });

        const pipeline = [
            { $match: { date: { $regex: `^${month}` } } },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                }
            },
        ];
        const stats = await Attendance.aggregate(pipeline);
        const summary = stats.reduce((acc, s) => { acc[s._id] = s.count; return acc; }, {});
        res.json({ month, summary });
    } catch (err) { next(err); }
};

exports.getSalaryReport = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const { month } = req.query;
        if (!month) return res.status(400).json({ error: 'month param required (YYYY-MM)' });

        const salaries = await Salary.find({ month })
            .populate('employeeId', 'name employeeId department')
            .lean();

        const totalNet = salaries.reduce((sum, s) => sum + s.netSalary, 0);
        const paid = salaries.filter((s) => s.status === 'paid').length;

        res.json({ month, salaries, totalNet, totalCount: salaries.length, paid });
    } catch (err) { next(err); }
};

exports.getWeeklyTrends = async (req, res, next) => {
    try {
        const Project = req.tenantDb.model('Project');
        const Task = req.tenantDb.model('Task');

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const [projectResults, taskResults] = await Promise.all([
            Project.aggregate([
                { $match: { updatedAt: { $gte: sevenDaysAgo } } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } },
                        count: { $sum: 1 }
                    }
                }
            ]),
            Task.aggregate([
                { $match: { updatedAt: { $gte: sevenDaysAgo } } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } },
                        count: { $sum: 1 }
                    }
                }
            ])
        ]);

        const projectMap = Object.fromEntries(projectResults.map(r => [r._id, r.count]));
        const taskMap = Object.fromEntries(taskResults.map(r => [r._id, r.count]));

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const chartData = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];

            chartData.push({
                name: days[date.getDay()],
                projects: projectMap[dateStr] || 0,
                tasks: taskMap[dateStr] || 0
            });
        }

        res.json(chartData);
    } catch (err) { next(err); }
};

exports.getCEOInsights = async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const Expense = req.tenantDb.model('Expense');
        const Salary = req.tenantDb.model('Salary');
        const Task = req.tenantDb.model('Task');
        const User = req.tenantDb.model('User');
        const Review = req.tenantDb.model('Review');

        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        // 1. Optimized Financial Trajectory (Bulk queries instead of loop)
        const startOfTrajectory = new Date();
        startOfTrajectory.setMonth(startOfTrajectory.getMonth() - 6);
        startOfTrajectory.setDate(1);
        startOfTrajectory.setHours(0, 0, 0, 0);
        const monthStrLimit = startOfTrajectory.toISOString().slice(0, 7);

        const [revenueData, expenseData, salaryData] = await Promise.all([
            Invoice.aggregate([
                { $match: { issueDate: { $gte: startOfTrajectory }, status: 'paid', deletedAt: null } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m", date: "$issueDate" } },
                        total: { $sum: '$totalAmount' }
                    }
                }
            ]),
            Expense.aggregate([
                { $match: { date: { $gte: startOfTrajectory }, status: 'approved', deletedAt: null } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
                        total: { $sum: '$amount' }
                    }
                }
            ]),
            Salary.aggregate([
                { $match: { month: { $gte: monthStrLimit }, status: 'paid', deletedAt: null } },
                {
                    $group: {
                        _id: '$month',
                        total: { $sum: '$netSalary' }
                    }
                }
            ])
        ]);

        const financialData = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthLabel = months[date.getMonth()];
            const monthKey = date.toISOString().slice(0, 7);

            const rev = revenueData.find(r => r._id === monthKey)?.total || 0;
            const ex = expenseData.find(e => e._id === monthKey)?.total || 0;
            const sal = salaryData.find(s => s._id === monthKey)?.total || 0;

            financialData.push({
                name: monthLabel,
                rev: rev,
                cost: ex + sal
            });
        }

        // 2. Task Velocity
        const [todo, inProgress, inReview, done] = await Promise.all([
            Task.countDocuments({ status: 'todo' }),
            Task.countDocuments({ status: 'in_progress' }),
            Task.countDocuments({ status: 'in_review' }),
            Task.countDocuments({ status: 'done' })
        ]);

        const taskVelocity = [
            { name: 'To Do', completed: 0, added: todo },
            { name: 'In Progress', completed: 0, added: inProgress },
            { name: 'In Review', completed: 0, added: inReview },
            { name: 'Done', completed: done, added: 0 }
        ];

        // 3. Performance Metrics
        const [totalUser, inactiveUser, reviews] = await Promise.all([
            User.countDocuments({ role: 'employee' }),
            User.countDocuments({ role: 'employee', isActive: false }),
            Review.aggregate([
                { $match: { overallRating: { $exists: true } } },
                { $group: { _id: null, avg: { $avg: '$overallRating' } } }
            ])
        ]);

        const retentionRate = totalUser > 0 ? Math.round(((totalUser - inactiveUser) / totalUser) * 100) : 100;
        const satisfactionScore = reviews[0]?.avg ? Math.round((reviews[0].avg / 5) * 100) : 0;

        res.json({
            financialTrajectory: financialData,
            taskVelocity,
            retentionRate,
            satisfactionScore
        });
    } catch (err) { next(err); }
};

exports.getAttendanceTrend = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        
        // Last 15 days
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 14);
        startDate.setHours(0, 0, 0, 0);

        const User = req.tenantDb.model('User');
        const activeEmployees = await User.countDocuments({ role: 'employee', isActive: true });

        const results = await Attendance.aggregate([
            { 
                $match: { 
                    createdAt: { $gte: startDate }
                } 
            },
            {
                $group: {
                    _id: '$date', // YYYY-MM-DD
                    present: {
                        $sum: {
                            $cond: [{ $in: ['$status', ['present', 'late', 'work_from_home', 'half_day']] }, 1, 0]
                        }
                    },
                    absent: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'absent'] }, 1, 0]
                        }
                    }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // Fill gaps
        const trendData = [];
        for (let i = 14; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const existing = results.find(r => r._id === dateStr);
            
            trendData.push({
                date: dateStr,
                display: date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
                present: existing ? existing.present : 0,
                absent: existing ? existing.absent : 0,
                total: activeEmployees
            });
        }

        res.json(trendData);
    } catch (err) { next(err); }
};
