'use strict';

exports.getAttendance = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const { employeeId, date, month, page = 1, limit = 100 } = req.query;
        const query = {};
        if (employeeId) query.employeeId = employeeId;
        if (date) query.date = date;
        if (month) query.date = { $regex: `^${month}` }; // YYYY-MM prefix match

        const skip = (Number(page) - 1) * Number(limit);
        const [records, total] = await Promise.all([
            Attendance.find(query)
                .populate('employeeId', 'name email employeeId photoUrl department')
                .populate('markedBy', 'name email')
                .sort({ date: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Attendance.countDocuments(query),
        ]);
        res.json({ records, total });
    } catch (err) { next(err); }
};

exports.getMyAttendance = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const { month } = req.query;
        const query = { employeeId: req.user._id };
        if (month) query.date = { $regex: `^${month}` };

        const records = await Attendance.find(query).sort({ date: -1 }).lean();
        res.json({ records });
    } catch (err) { next(err); }
};

exports.getMonthlyReport = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const User = req.tenantDb.model('User');
        const { month } = req.query; // YYYY-MM
        if (!month) return res.status(400).json({ error: 'month param required (YYYY-MM)' });

        // Include ALL active users (not just employees)
        const employees = await User.find({ isActive: true, role: { $ne: 'client' } }).lean();
        const records = await Attendance.find({ date: { $regex: `^${month}` } }).lean();

        // Count working days in the month (Mon–Sat, or all — simplified to calendar days minus Sundays)
        const [y, m] = month.split('-').map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        let workingDays = 0;
        for (let d = 1; d <= daysInMonth; d++) {
            const day = new Date(y, m - 1, d).getDay();
            if (day !== 0) workingDays++; // exclude Sundays
        }

        // Build summary per employee
        const summary = employees.map((emp) => {
            const empRecords = records.filter((r) => r.employeeId.toString() === emp._id.toString());
            const countBy = (status) => empRecords.filter((r) => r.status === status).length;
            const present = countBy('present');
            const late = countBy('late');
            const halfDay = countBy('half_day');
            const wfh = countBy('work_from_home');
            const onLeave = countBy('on_leave');
            const absent = countBy('absent');
            const totalMarked = empRecords.length;
            const attendanceRate = workingDays > 0 ? Math.round(((present + late + wfh + halfDay * 0.5) / workingDays) * 100) : 0;
            // Latest check-in/out
            const checkIns = empRecords.filter(r => r.checkIn).map(r => r.checkIn).sort();
            const checkOuts = empRecords.filter(r => r.checkOut).map(r => r.checkOut).sort().reverse();
            return {
                employee: { _id: emp._id, name: emp.name, employeeId: emp.employeeId, department: emp.department, role: emp.role, photoUrl: emp.photoUrl },
                present, absent, late, halfDay, wfh, onLeave,
                total: totalMarked,
                workingDays,
                attendanceRate,
                avgCheckIn: checkIns[Math.floor(checkIns.length / 2)] || null,
            };
        });

        // Overall stats
        const totalPresent = summary.reduce((a, s) => a + s.present, 0);
        const totalAbsent = summary.reduce((a, s) => a + s.absent, 0);
        const totalLate = summary.reduce((a, s) => a + s.late, 0);
        const totalWFH = summary.reduce((a, s) => a + s.wfh, 0);
        const totalLeave = summary.reduce((a, s) => a + s.onLeave, 0);

        res.json({
            month, summary, employeeCount: employees.length, workingDays,
            totals: { present: totalPresent, absent: totalAbsent, late: totalLate, wfh: totalWFH, onLeave: totalLeave },
        });
    } catch (err) { next(err); }
};

exports.markAttendance = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const { employeeId, date, status, checkIn, checkOut, notes } = req.body;
        const record = await Attendance.findOneAndUpdate(
            { employeeId, date },
            { status, checkIn, checkOut, notes, markedBy: req.user._id },
            { upsert: true, new: true, runValidators: true }
        ).lean();

        // Trigger automation for late or absent
        if (status === 'late' || status === 'absent') {
            const AutomationService = require('../services/automation.service');
            await AutomationService.trigger({
                eventType: `attendance_${status}`,
                triggeredBy: req.user._id,
                targetUser: employeeId,
                description: `Employee was marked ${status} for ${date}`,
                metadata: { date, status }
            }, req.tenantDb);
        }

        res.status(200).json({ record });
    } catch (err) { next(err); }
};

exports.updateAttendance = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const record = await Attendance.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).lean();
        if (!record) return res.status(404).json({ error: 'Record not found' });
        res.json({ record });
    } catch (err) { next(err); }
};

// --- Automated Attendance Methods ---

const calculateWorkHours = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    const [h1, m1] = checkIn.split(':').map(Number);
    const [h2, m2] = checkOut.split(':').map(Number);
    const diff = (h2 * 60 + m2) - (h1 * 60 + m1);
    return Math.max(0, Number((diff / 60).toFixed(2)));
};

const determineShiftStatus = (checkIn, standardStart, gracePeriod) => {
    const [h1, m1] = checkIn.split(':').map(Number);
    const [h2, m2] = standardStart.split(':').map(Number);
    const actualTotal = h1 * 60 + m1;
    const standardTotal = h2 * 60 + m2;
    
    if (actualTotal < standardTotal) return 'before_start';
    if (actualTotal <= standardTotal + gracePeriod) return 'on_time';
    return 'late';
};

const determineExitStatus = (checkOut, standardEnd) => {
    if (!checkOut || !standardEnd) return 'on_time';
    const [h1, m1] = checkOut.split(':').map(Number);
    const [h2, m2] = standardEnd.split(':').map(Number);
    const actualTotal = h1 * 60 + m1;
    const standardTotal = h2 * 60 + m2;
    
    if (actualTotal < standardTotal) return 'early_exit';
    return 'on_time';
};

exports.autoCheckIn = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne().lean() || {};
        
        const date = new Date().toISOString().split('T')[0];
        const now = new Date();
        const checkInTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        // Check if already checked in today
        let record = await Attendance.findOne({ employeeId: req.user._id, date });
        if (record && record.checkIn) {
            return res.json({ message: 'Already checked in', record });
        }

        const standardStart = config.standardStartTime || '09:00';
        const grace = config.gracePeriod || 15;
        const shiftStatus = determineShiftStatus(checkInTime, standardStart, grace);

        record = await Attendance.findOneAndUpdate(
            { employeeId: req.user._id, date },
            { 
                checkIn: checkInTime, 
                status: shiftStatus === 'late' ? 'late' : 'present',
                shiftStatus,
                markedBy: req.user._id 
            },
            { upsert: true, new: true }
        ).lean();

        res.json({ message: 'Checked in successfully', record });
    } catch (err) { next(err); }
};

exports.autoCheckOut = async (req, res, next) => {
    try {
        const Attendance = req.tenantDb.model('Attendance');
        const date = new Date().toISOString().split('T')[0];
        const now = new Date();
        const checkOutTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const record = await Attendance.findOne({ employeeId: req.user._id, date });
        if (!record) return res.status(404).json({ error: 'No attendance record found for today' });
        if (!record.checkIn) return res.status(400).json({ error: 'Cannot check out without check-in' });

        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne().lean() || {};
        const standardEnd = config.standardEndTime || '18:00';

        const workHours = calculateWorkHours(record.checkIn, checkOutTime);
        const exitStatus = determineExitStatus(checkOutTime, standardEnd);
        
        const updated = await Attendance.findByIdAndUpdate(
            record._id,
            { 
                checkOut: checkOutTime, 
                workHours,
                // Only update shiftStatus if it was on_time/before_start/late to avoid overwriting early_exit if they check in and out multiple times (though unique index prevents multiple records)
                // Actually, if they were 'late' but had an 'early_exit', maybe we should combine states? 
                // Given the enum, let's prioritize the most "regrettable" status or just set early_exit if applicable.
                shiftStatus: exitStatus === 'early_exit' ? 'early_exit' : record.shiftStatus 
            },
            { new: true }
        ).lean();

        res.json({ message: 'Checked out successfully', record: updated });
    } catch (err) { next(err); }
};
