'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import api from '../../../lib/api';
import {
    Calendar, Loader2, CheckCheck, X, Clock, Home,
    Plus, FileText, CheckCircle, XCircle, Palmtree, Pencil, Trash2, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import MarkAttendanceModal from '../../../components/MarkAttendanceModal';
import { useAuth } from '../../../lib/auth-context';
import toast from 'react-hot-toast';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line
} from 'recharts';

// ─── Types ────────────────────────────────────────────────────────────────────
type TabType = 'attendance' | 'leaves' | 'holidays';

// ─── Constants ────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: any }> = {
    present: { label: 'Present', cls: 'badge-green', icon: CheckCheck },
    absent: { label: 'Absent', cls: 'badge-red', icon: X },
    late: { label: 'Late', cls: 'badge-orange', icon: Clock },
    half_day: { label: 'Half Day', cls: 'badge-orange', icon: Clock },
    work_from_home: { label: 'WFH', cls: 'badge-blue', icon: Home },
    on_leave: { label: 'Leave', cls: 'badge-purple', icon: Calendar },
};

const LEAVE_TYPE_COLORS: Record<string, string> = {
    sick: 'badge-red', casual: 'badge-blue', annual: 'badge-green',
    maternity: 'badge-purple', paternity: 'badge-purple', unpaid: 'badge-gray', other: 'badge-gray',
};

const HOLIDAY_TYPE_COLORS: Record<string, string> = {
    national: 'badge-blue', optional: 'badge-orange', company: 'badge-green',
};

function thisMonthStr() { return new Date().toISOString().slice(0, 7); }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function thisYear() { return new Date().getFullYear(); }

// ─── Leave Request Modal ───────────────────────────────────────────────────────
function LeaveRequestModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
    const [form, setForm] = useState({ type: 'casual', startDate: todayStr(), endDate: todayStr(), reason: '' });
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/api/leaves', form);
            toast.success('Leave request submitted!');
            onSuccess();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to submit');
        } finally { setLoading(false); }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">Request Leave</h2>
                    <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center" aria-label="Close modal" title="Close">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                    <div>
                        <label className="label" htmlFor="leave-type">Leave Type</label>
                        <select id="leave-type" value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className="select" title="Select leave type">
                            {['sick', 'casual', 'annual', 'maternity', 'paternity', 'unpaid', 'other'].map(t => (
                                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                            ))}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="label" htmlFor="start-date">Start Date</label>
                            <input id="start-date" type="date" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} className="input" required title="Start Date" />
                        </div>
                        <div>
                            <label className="label" htmlFor="end-date">End Date</label>
                            <input id="end-date" type="date" value={form.endDate} onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))} className="input" required title="End Date" />
                        </div>
                    </div>
                    <div>
                        <label className="label">Reason</label>
                        <textarea value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} className="input resize-none" rows={3} placeholder="Briefly describe the reason..." />
                    </div>
                    <div className="flex justify-end gap-3 pt-1">
                        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
                        <button type="submit" disabled={loading} className="btn-primary">
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Request'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ─── View Leave Modal ────────────────────────────────────────────────────────
function ViewLeaveModal({ leave, onClose }: { leave: any; onClose: () => void }) {
    if (!leave) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">Leave Details</h2>
                    <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center" aria-label="Close modal" title="Close">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>
                <div className="px-6 py-5 space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold">
                            {leave.employeeId?.name?.[0]?.toUpperCase()}
                        </div>
                        <div>
                            <p className="font-semibold text-gray-900">{leave.employeeId?.name}</p>
                            <p className="text-xs text-gray-500">{leave.employeeId?.department} • {leave.employeeId?.employeeId}</p>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-gray-50 rounded-xl">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Type</p>
                            <span className={clsx('badge capitalize', LEAVE_TYPE_COLORS[leave.type] || 'badge-gray')}>{leave.type}</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-xl">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Status</p>
                            <span className={clsx('badge capitalize', leave.status === 'approved' ? 'badge-green' : leave.status === 'rejected' ? 'badge-red' : 'badge-orange')}>
                                {leave.status}
                            </span>
                        </div>
                    </div>

                    <div className="p-3 bg-gray-50 rounded-xl">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Duration</p>
                        <p className="text-sm text-gray-700 font-medium">{leave.startDate} to {leave.endDate} ({leave.days} days)</p>
                    </div>

                    <div className="p-3 bg-gray-50 rounded-xl">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Reason</p>
                        <p className="text-sm text-gray-600 whitespace-pre-wrap">{leave.reason || "No reason provided."}</p>
                    </div>

                    {leave.reviewedBy && (
                        <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100/50">
                            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">Reviewed By</p>
                            <p className="text-sm text-indigo-700 font-medium">{leave.reviewedBy.name}</p>
                        </div>
                    )}

                    <div className="flex justify-end pt-2">
                        <button onClick={onClose} className="btn-primary w-full shadow-lg shadow-indigo-200">Close</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── Holiday Modal ─────────────────────────────────────────────────────────────
function HolidayModal({
    holiday,
    onClose,
    onSuccess,
}: {
    holiday?: any;
    onClose: () => void;
    onSuccess: () => void;
}) {
    const [form, setForm] = useState({
        name: holiday?.name || '',
        date: holiday?.date || todayStr(),
        type: holiday?.type || 'national',
        description: holiday?.description || '',
    });
    const [loading, setLoading] = useState(false);
    const isEdit = !!holiday?._id;

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.put(`/api/holidays/${holiday._id}`, form);
                toast.success('Holiday updated');
            } else {
                await api.post('/api/holidays', form);
                toast.success('Holiday added');
            }
            onSuccess();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to save holiday');
        } finally { setLoading(false); }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">{isEdit ? 'Edit Holiday' : 'Add Holiday'}</h2>
                    <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center" aria-label="Close modal" title="Close">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                    <div>
                        <label className="label">Holiday Name</label>
                        <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="input" placeholder="e.g. Republic Day" required />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="label" htmlFor="holiday-date">Date</label>
                            <input id="holiday-date" type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} className="input" required title="Holiday Date" />
                        </div>
                        <div>
                            <label className="label" htmlFor="holiday-type">Type</label>
                            <select id="holiday-type" value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className="select" title="Holiday Type">
                                <option value="national">National</option>
                                <option value="optional">Optional</option>
                                <option value="company">Company</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="label">Description (optional)</label>
                        <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className="input resize-none" rows={2} placeholder="Brief description..." />
                    </div>
                    <div className="flex justify-end gap-3 pt-1">
                        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
                        <button type="submit" disabled={loading} className="btn-primary">
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Save Changes' : 'Add Holiday'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ─── Main Page (inner — uses useSearchParams) ─────────────────────────────────
function AttendancePageInner() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { user } = useAuth();

    const initialTab = (searchParams.get('tab') as TabType) || 'attendance';
    const [tab, setTab] = useState<TabType>(initialTab);

    // Sync tab with URL
    const handleTabChange = (t: TabType) => {
        setTab(t);
        const url = t === 'attendance' ? '/dashboard/attendance' : `/dashboard/attendance?tab=${t}`;
        router.replace(url, { scroll: false });
    };

    // Attendance state
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [month, setMonth] = useState(thisMonthStr());
    const [showMark, setShowMark] = useState(false);

    // Leave state
    const [leaves, setLeaves] = useState<any[]>([]);
    const [leavesLoading, setLeavesLoading] = useState(true);
    const [showLeave, setShowLeave] = useState(false);

    // Holiday state
    const [holidays, setHolidays] = useState<any[]>([]);
    const [holidaysLoading, setHolidaysLoading] = useState(true);
    const [showHolidayModal, setShowHolidayModal] = useState(false);
    const [editingHoliday, setEditingHoliday] = useState<any>(null);
    const [year, setYear] = useState(thisYear());

    // Trend state
    const [trendData, setTrendData] = useState<any[]>([]);
    const [trendLoading, setTrendLoading] = useState(true);
    const [trendRange, setTrendRange] = useState('7');
    const [trendGrouping, setTrendGrouping] = useState('weekly');

    const [selectedLeave, setSelectedLeave] = useState<any>(null);

    const isHR = user?.role === 'admin' || user?.role === 'hr' || user?.role === 'manager';

    // ── Data loaders ──
    function loadAttendance() {
        setLoading(true);
        api.get('/api/attendance', { params: { month } })
            .then(({ data }) => setRecords(data.records || []))
            .catch(() => setRecords([]))
            .finally(() => setLoading(false));
    }

    function loadLeaves() {
        setLeavesLoading(true);
        api.get('/api/leaves', { params: { month } })
            .then(({ data }) => setLeaves(data.leaves || []))
            .catch(() => setLeaves([]))
            .finally(() => setLeavesLoading(false));
    }

    function loadHolidays() {
        setHolidaysLoading(true);
        api.get('/api/holidays', { params: { year } })
            .then(({ data }) => setHolidays(data.holidays || []))
            .catch(() => setHolidays([]))
            .finally(() => setHolidaysLoading(false));
    }

    function loadTrend() {
        setTrendLoading(true);
        api.get(`/api/hrms/attendance-trend?range=${trendRange}&grouping=${trendGrouping}`)
            .then(({ data }) => setTrendData(data || []))
            .catch(() => setTrendData([]))
            .finally(() => setTrendLoading(false));
    }

    useEffect(() => { loadAttendance(); }, [month]);
    useEffect(() => { loadLeaves(); }, [month]);
    useEffect(() => { loadHolidays(); }, [year]);
    useEffect(() => { loadTrend(); }, [trendRange, trendGrouping]);

    // Sync tab if URL param changes externally (e.g. sidebar link)
    useEffect(() => {
        const t = (searchParams.get('tab') as TabType) || 'attendance';
        setTab(t);
    }, [searchParams]);

    async function handleReviewLeave(id: string, status: 'approved' | 'rejected') {
        try {
            await api.put(`/api/leaves/${id}/review`, { status });
            toast.success(`Leave ${status}`);
            setLeaves(prev => prev.map(l => l._id === id ? { ...l, status } : l));
        } catch { toast.error('Failed to update leave'); }
    }

    async function handleDeleteHoliday(id: string) {
        if (!confirm('Delete this holiday?')) return;
        try {
            await api.delete(`/api/holidays/${id}`);
            toast.success('Holiday deleted');
            setHolidays(prev => prev.filter(h => h._id !== id));
        } catch { toast.error('Failed to delete'); }
    }

    const pendingLeaves = leaves.filter(l => l.status === 'pending').length;

    return (
        <div>
            {showMark && (
                <MarkAttendanceModal
                    onClose={() => setShowMark(false)}
                    onSuccess={() => { setShowMark(false); loadAttendance(); }}
                />
            )}
            {showLeave && (
                <LeaveRequestModal
                    onClose={() => setShowLeave(false)}
                    onSuccess={() => { setShowLeave(false); loadLeaves(); }}
                />
            )}
            {(showHolidayModal || editingHoliday) && (
                <HolidayModal
                    holiday={editingHoliday}
                    onClose={() => { setShowHolidayModal(false); setEditingHoliday(null); }}
                    onSuccess={() => { setShowHolidayModal(false); setEditingHoliday(null); loadHolidays(); }}
                />
            )}
            {selectedLeave && (
                <ViewLeaveModal
                    leave={selectedLeave}
                    onClose={() => setSelectedLeave(null)}
                />
            )}

            {/* Page Header */}
            <div className="page-header flex items-center justify-between">
                <div>
                    <h1 className="page-title">Attendance &amp; HR</h1>
                    <p className="page-subtitle">Track attendance, leave requests, and company holidays</p>
                </div>
                <div className="flex items-center gap-2">
                    {tab === 'attendance' && (
                        <>
                            <button onClick={() => setShowLeave(true)} className="btn-secondary flex items-center gap-1.5">
                                <FileText className="w-4 h-4" /> Request Leave
                            </button>
                            {isHR && (
                                <button onClick={() => setShowMark(true)} className="btn-primary">
                                    <Plus className="w-4 h-4" />Mark Attendance
                                </button>
                            )}
                        </>
                    )}
                    {tab === 'leaves' && (
                        <button onClick={() => setShowLeave(true)} className="btn-secondary flex items-center gap-1.5">
                            <FileText className="w-4 h-4" /> Request Leave
                        </button>
                    )}
                    {tab === 'holidays' && isHR && (
                        <button onClick={() => setShowHolidayModal(true)} className="btn-primary flex items-center gap-1.5">
                            <Plus className="w-4 h-4" /> Add Holiday
                        </button>
                    )}
                </div>
            </div>

            {/* Tab Bar */}
            <div className="flex gap-1 mb-5 bg-gray-100 rounded-xl p-1 w-max">
                <button
                    onClick={() => handleTabChange('attendance')}
                    className={clsx('px-4 py-1.5 rounded-lg text-sm font-medium transition-all', tab === 'attendance' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500')}
                >
                    Attendance Records
                </button>
                <button
                    onClick={() => handleTabChange('leaves')}
                    className={clsx('px-4 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5', tab === 'leaves' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500')}
                >
                    Leave Requests
                    {pendingLeaves > 0 && <span className="bg-orange-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center">{pendingLeaves}</span>}
                </button>
                <button
                    onClick={() => handleTabChange('holidays')}
                    className={clsx('px-4 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5', tab === 'holidays' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500')}
                >
                    <Palmtree className="w-3.5 h-3.5" /> Holidays
                </button>
            </div>

            {/* ── ATTENDANCE TAB ── */}
            {tab === 'attendance' && (
                <>
                    {/* Attendance Trend Chart */}
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6 }}
                        className="card p-5 mb-6"
                    >
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h3 className="font-bold text-gray-900">Attendance Trend</h3>
                                <p className="text-xs text-gray-500">
                                    {trendGrouping === 'monthly' ? 'Monthly' : trendGrouping === 'weekly' ? 'Weekly' : 'Daily'} breakdown for selected range
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-200">
                                    <select 
                                        value={trendRange}
                                        onChange={(e) => setTrendRange(e.target.value)}
                                        className="text-[10px] font-bold bg-transparent border-none focus:ring-0 text-gray-500 px-2 cursor-pointer"
                                    >
                                        <option value="7">7D</option>
                                        <option value="30">30D</option>
                                        <option value="90">90D</option>
                                        <option value="all">ALL</option>
                                    </select>
                                    <div className="w-px h-3 bg-gray-200" />
                                    <div className="flex items-center gap-1">
                                        <button 
                                            onClick={() => setTrendGrouping('daily')}
                                            className={`px-2 py-0.5 text-[10px] font-bold rounded transition-all ${trendGrouping === 'daily' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                        >
                                            D
                                        </button>
                                        <button 
                                            onClick={() => setTrendGrouping('weekly')}
                                            className={`px-2 py-0.5 text-[10px] font-bold rounded transition-all ${trendGrouping === 'weekly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                        >
                                            W
                                        </button>
                                        <button 
                                            onClick={() => setTrendGrouping('monthly')}
                                            className={`px-2 py-0.5 text-[10px] font-bold rounded transition-all ${trendGrouping === 'monthly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                        >
                                            M
                                        </button>
                                    </div>
                                </div>
                                <div className="w-px h-4 bg-gray-200" />
                                <div className="flex items-center gap-4 text-xs font-medium">
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                                        <span className="text-gray-600">Present</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-2.5 h-2.5 rounded-full bg-rose-400"></div>
                                        <span className="text-gray-600">Absent</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        {trendLoading ? (
                            <div className="h-[260px] flex items-center justify-center">
                                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                            </div>
                        ) : (
                            <div className="h-[260px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={trendData}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis 
                                            dataKey="display" 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            dy={10}
                                        />
                                        <YAxis 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                        />
                                        <Tooltip 
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                                        />
                                        <Legend 
                                            verticalAlign="top" 
                                            align="right" 
                                            iconType="circle" 
                                            wrapperStyle={{ paddingBottom: '20px', fontSize: '12px', fontWeight: 500 }} 
                                        />
                                        <Line 
                                            type="monotone" 
                                            dataKey="total" 
                                            name="Total Employees" 
                                            stroke="#6366f1" 
                                            strokeWidth={3} 
                                            dot={{ r: 3, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }}
                                            activeDot={{ r: 5, strokeWidth: 0 }}
                                        />
                                        <Line 
                                            type="monotone" 
                                            dataKey="present" 
                                            name="Present" 
                                            stroke="#10b981" 
                                            strokeWidth={3} 
                                            dot={{ r: 3, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                                            activeDot={{ r: 5, strokeWidth: 0 }}
                                        />
                                        <Line 
                                            type="monotone" 
                                            dataKey="absent" 
                                            name="Absent" 
                                            stroke="#ef4444" 
                                            strokeWidth={3} 
                                            dot={{ r: 3, fill: '#ef4444', strokeWidth: 2, stroke: '#fff' }}
                                            activeDot={{ r: 5, strokeWidth: 0 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </motion.div>

                    <div className="flex gap-3 mb-5">
                        <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="input w-48" title="Filter by Month" aria-label="Select month and year" />
                    </div>
                    {loading ? (
                        <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>
                    ) : (
                        <div className="card">
                            <div className="table-wrapper">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Employee</th><th>Date</th><th>Status</th>
                                            <th>Check In</th><th>Check Out</th><th>Work Hrs</th><th>Shift</th><th>Marked By</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {records.map((r) => {
                                            const cfg = STATUS_CONFIG[r.status] || { label: r.status, cls: 'badge-gray', icon: Clock };
                                            const Icon = cfg.icon;
                                            return (
                                                <tr key={r._id}>
                                                    <td>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center flex-shrink-0">
                                                                <span className="text-white text-xs font-bold">{r.employeeId?.name?.[0]?.toUpperCase()}</span>
                                                            </div>
                                                            <div>
                                                                <p className="font-medium text-gray-900 text-sm">{r.employeeId?.name}</p>
                                                                <p className="text-xs text-gray-400">{r.employeeId?.employeeId}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="font-mono text-sm text-gray-600">{r.date}</td>
                                                    <td>
                                                        <span className={clsx('badge gap-1', cfg.cls)}>
                                                            <Icon className="w-3 h-3" />{cfg.label}
                                                        </span>
                                                    </td>
                                                    <td className="text-gray-600 text-sm">{r.checkIn || '—'}</td>
                                                    <td className="text-gray-600 text-sm">{r.checkOut || '—'}</td>
                                                    <td className="text-gray-700 font-bold text-sm">{r.workHours || '0.00'}</td>
                                                    <td>
                                                        <span className={clsx(
                                                            "px-2 py-0.5 rounded-full text-[10px] font-bold capitalize",
                                                            r.shiftStatus === 'on_time' ? "bg-emerald-100 text-emerald-700" : 
                                                            r.shiftStatus === 'late' ? "bg-rose-100 text-rose-700" : 
                                                            r.shiftStatus === 'before_start' ? "bg-blue-100 text-blue-700" : 
                                                            r.shiftStatus === 'early_exit' ? "bg-amber-100 text-amber-700" : 
                                                            "bg-gray-100 text-gray-700"
                                                        )}>
                                                            {(r.shiftStatus || 'N/A').replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="text-gray-500 text-xs">{r.markedBy?.name || '—'}</td>
                                                </tr>
                                            );
                                        })}
                                        {records.length === 0 && (
                                            <tr><td colSpan={6} className="text-center py-12 text-gray-400">No attendance records for {month}</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ── LEAVES TAB ── */}
            {tab === 'leaves' && (
                <>
                    <div className="flex gap-3 mb-5">
                        <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="input w-48" title="Filter Leaves by Month" aria-label="Select month for leave requests" />
                    </div>
                    {leavesLoading ? (
                        <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>
                    ) : (
                        <div className="card">
                            <div className="table-wrapper">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Employee</th><th>Type</th><th>From</th><th>To</th>
                                            <th>Days</th><th>Reason</th><th>Status</th>
                                            {isHR && <th>Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {leaves.map((l: any) => (
                                            <tr key={l._id}>
                                                <td>
                                                    <p className="font-medium text-gray-900 text-sm">{l.employeeId?.name}</p>
                                                    <p className="text-xs text-gray-400">{l.employeeId?.department}</p>
                                                </td>
                                                <td><span className={clsx('badge', LEAVE_TYPE_COLORS[l.type] || 'badge-gray')}>{l.type}</span></td>
                                                <td className="text-sm text-gray-600">{l.startDate}</td>
                                                <td className="text-sm text-gray-600">{l.endDate}</td>
                                                <td className="text-sm font-medium text-gray-800">{l.days}d</td>
                                                <td className="text-sm text-gray-500 max-w-[150px] truncate">{l.reason || '—'}</td>
                                                <td>
                                                    <span className={clsx('badge', l.status === 'approved' ? 'badge-green' : l.status === 'rejected' ? 'badge-red' : 'badge-orange')}>
                                                        {l.status}
                                                    </span>
                                                </td>
                                                {isHR && (
                                                    <td>
                                                        <div className="flex items-center gap-1.5">
                                                            <button onClick={() => setSelectedLeave(l)} className="w-6 h-6 rounded-md bg-indigo-50 hover:bg-indigo-100 flex items-center justify-center text-indigo-600 transition-colors" title="View Details">
                                                                <Eye className="w-4 h-4" />
                                                            </button>
                                                            {l.status === 'pending' ? (
                                                                <>
                                                                    <button onClick={() => handleReviewLeave(l._id, 'approved')} className="w-6 h-6 rounded-md bg-green-50 hover:bg-green-100 flex items-center justify-center text-green-600 transition-colors" title="Approve">
                                                                        <CheckCircle className="w-4 h-4" />
                                                                    </button>
                                                                    <button onClick={() => handleReviewLeave(l._id, 'rejected')} className="w-6 h-6 rounded-md bg-red-50 hover:bg-red-100 flex items-center justify-center text-red-500 transition-colors" title="Reject">
                                                                        <XCircle className="w-4 h-4" />
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <span className="text-[10px] font-medium text-gray-400 uppercase tracking-tighter">Reviewed</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                        {leaves.length === 0 && (
                                            <tr><td colSpan={8} className="text-center py-12 text-gray-400">No leave requests for {month}</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ── HOLIDAYS TAB ── */}
            {tab === 'holidays' && (
                <>
                    <div className="flex gap-3 mb-5">
                        <select value={year} onChange={e => setYear(Number(e.target.value))} className="select w-36" title="Select Year" aria-label="Filter holidays by year">
                            {[thisYear() - 1, thisYear(), thisYear() + 1].map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                        <p className="text-sm text-gray-500 self-center">{holidays.length} holiday{holidays.length !== 1 ? 's' : ''} this year</p>
                    </div>
                    {holidaysLoading ? (
                        <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>
                    ) : (
                        <div className="card">
                            <div className="table-wrapper">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Name</th><th>Date</th><th>Type</th><th>Description</th>
                                            {isHR && <th>Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {holidays.map((h: any) => (
                                            <tr key={h._id}>
                                                <td className="font-medium text-gray-900 flex items-center gap-2">
                                                    <Palmtree className="w-4 h-4 text-amber-500 flex-shrink-0" />
                                                    {h.name}
                                                </td>
                                                <td className="font-mono text-sm text-gray-600">{h.date}</td>
                                                <td>
                                                    <span className={clsx('badge capitalize', HOLIDAY_TYPE_COLORS[h.type] || 'badge-gray')}>
                                                        {h.type}
                                                    </span>
                                                </td>
                                                <td className="text-sm text-gray-500 max-w-[200px] truncate">{h.description || '—'}</td>
                                                {isHR && (
                                                    <td>
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={() => setEditingHoliday(h)}
                                                                className="w-7 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 flex items-center justify-center text-indigo-600 transition-colors"
                                                                title="Edit"
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteHoliday(h._id)}
                                                                className="w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 flex items-center justify-center text-red-500 transition-colors"
                                                                title="Delete"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                        {holidays.length === 0 && (
                                            <tr>
                                                <td colSpan={isHR ? 5 : 4} className="text-center py-12 text-gray-400">
                                                    No holidays found for {year}.
                                                    {isHR && <span className="text-indigo-500 cursor-pointer ml-1" onClick={() => setShowHolidayModal(true)}>Add one now →</span>}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

// ─── Wrapper with Suspense (required for useSearchParams) ─────────────────────
export default function AttendancePage() {
    return (
        <Suspense fallback={<div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>}>
            <AttendancePageInner />
        </Suspense>
    );
}
