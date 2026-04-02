'use strict';

const moment = require('moment');

class PayrollService {
    /**
     * Calculate monthly salary for an employee based on attendance, leaves and holidays
     * @param {string} employeeId 
     * @param {string} month - YYYY-MM
     * @param {Object} tenantDb 
     */
    async calculateMonthlySalary(employeeId, month, tenantDb) {
        const User = tenantDb.model('User');
        const Attendance = tenantDb.model('Attendance');
        const Leave = tenantDb.model('Leave');
        const Holiday = tenantDb.model('Holiday');

        // 1. Fetch Employee details
        const employee = await User.findById(employeeId).select('name salary bonuses');
        if (!employee || !employee.salary) {
            throw new Error('Employee not found or base salary not set');
        }

        const baseSalary = employee.salary;
        const employeeBonuses = employee.bonuses || 0;
        const daysInMonth = moment(month, 'YYYY-MM').daysInMonth();
        
        const startOfMonth = `${month}-01`;
        const endOfMonth = `${month}-${daysInMonth}`;
        const year = parseInt(month.split('-')[0]);

        // 2. Parallel Data Fetching
        const [attendanceRecords, leaves, monthlyHolidays] = await Promise.all([
            Attendance.find({ employeeId, date: { $gte: startOfMonth, $lte: endOfMonth } }),
            Leave.find({ employeeId, status: 'approved', $or: [
                { startDate: { $gte: startOfMonth, $lte: endOfMonth } },
                { endDate: { $gte: startOfMonth, $lte: endOfMonth } }
            ]}),
            Holiday.find({ date: { $gte: startOfMonth, $lte: endOfMonth } })
        ]);

        // 3. Counters
        let presentDays = 0;
        let halfDays = 0;
        let absentDays = 0;
        let lateDays = 0;
        let paidLeaveDays = 0;
        let unpaidLeaveDays = 0;

        attendanceRecords.forEach(rec => {
            if (rec.status === 'present' || rec.status === 'work_from_home') presentDays++;
            else if (rec.status === 'late') { presentDays++; lateDays++; }
            else if (rec.status === 'half_day') halfDays++;
            else if (rec.status === 'absent') absentDays++;
        });

        const mStart = moment(startOfMonth);
        const mEnd = moment(endOfMonth);

        leaves.forEach(l => {
            const lStart = moment(l.startDate);
            const lEnd = moment(l.endDate);
            
            // Intersection of leave period and month period
            const intersectStart = moment.max(mStart, lStart);
            const intersectEnd = moment.min(mEnd, lEnd);
            
            if (intersectStart.isSameOrBefore(intersectEnd)) {
                const monthDays = intersectEnd.diff(intersectStart, 'days') + 1;
                if (l.type === 'unpaid') unpaidLeaveDays += monthDays;
                else paidLeaveDays += monthDays;
            }
        });

        const holidayCount = monthlyHolidays.length;

        // 4. Enterprise Calculation Logic
        const perDaySalary = baseSalary / daysInMonth;
        
        // Effective days = (Present + HalfDay*0.5 + PaidLeave + Holidays)
        // Note: Holidays are usually paid for full-time employees.
        let effectiveDays = presentDays + (halfDays * 0.5) + paidLeaveDays + holidayCount;
        
        // Cap effective days to total days in month to prevent logic errors/double counting
        effectiveDays = Math.min(daysInMonth, effectiveDays);
        
        const grossSalary = Math.round(effectiveDays * perDaySalary);
        
        // Deductions
        // Professional Tax (PT) - Simplistic Enterprise Rule (e.g. ₹200 if Gross > 15k)
        let ptDeduction = 0;
        if (grossSalary > 15000) ptDeduction = 200;

        // Late Coming Deduction (Optional: e.g. 5% of per day if > 3 late days)
        let lateDeduction = 0;
        if (lateDays > 3) {
            lateDeduction = Math.round((lateDays - 3) * (perDaySalary * 0.1)); // 10% penalty for late coming beyond 3 days
        }

        const totalDeductions = ptDeduction + lateDeduction;
        const netSalary = grossSalary + employeeBonuses - totalDeductions;

        return {
            employeeId: employee._id,
            employeeName: employee.name,
            month,
            baseSalary,
            perDaySalary: Math.round(perDaySalary),
            totalDays: daysInMonth,
            presentDays,
            halfDays,
            holidayCount,
            paidLeaves: paidLeaveDays,
            unpaidLeaves: unpaidLeaveDays,
            lateDays,
            bonuses: employeeBonuses,
            deductions: totalDeductions,
            netSalary: Math.max(0, Math.round(netSalary)),
            notes: `Auto-generated. PT: ₹${ptDeduction}. Late Penalty: ₹${lateDeduction}. Holiday Credit: ${holidayCount} days.`,
            meta: {
                pt: ptDeduction,
                latePenalty: lateDeduction,
                gross: grossSalary
            }
        };
    }
}

module.exports = new PayrollService();
