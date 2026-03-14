'use client';

import { useEffect, useState } from 'react';
import {
    Plus, ChevronLeft, ChevronRight, Clock,
    Calendar as CalendarIcon, Save, Trash2,
    CheckCircle2, AlertCircle, Briefcase,
    FileText, User, Filter, Download, Loader2
} from 'lucide-react';
import clsx from 'clsx';
import api from '../../../lib/api';
import toast from 'react-hot-toast';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks } from 'date-fns';

export default function TimeSheetsPage() {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [loading, setLoading] = useState(true);
    const [logs, setLogs] = useState<any[]>([]);
    const [projects, setProjects] = useState<any[]>([]);
    
    const [newLog, setNewLog] = useState({
        projectId: '',
        description: '',
        hours: ''
    });
    const [saving, setSaving] = useState(false);

    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
    const selectedWeekDisplay = `${format(weekStart, 'dd MMM')} - ${format(weekEnd, 'dd MMM yyyy')}`;

    async function fetchData() {
        setLoading(true);
        try {
            const [logsRes, projectsRes] = await Promise.all([
                api.get('/api/timelogs', {
                    params: {
                        startDate: weekStart.toISOString(),
                        endDate: weekEnd.toISOString()
                    }
                }),
                api.get('/api/projects')
            ]);
            setLogs(logsRes.data.logs || []);
            setProjects(projectsRes.data.projects || []);
        } catch (error) {
            toast.error('Failed to load time tracking data');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchData();
    }, [currentDate]);

    const handlePreviousWeek = () => setCurrentDate(subWeeks(currentDate, 1));
    const handleNextWeek = () => setCurrentDate(addWeeks(currentDate, 1));
    const handleGoToCurrent = () => setCurrentDate(new Date());

    const totalHours = logs.reduce((acc, log) => acc + (log.durationMinutes || 0) / 60, 0);
    const billableAmount = totalHours * 50; // Assuming $50/hr for billable items

    const handleSubmit = async () => {
        if (!newLog.projectId || !newLog.description || !newLog.hours) {
            return toast.error('Please fill all fields');
        }
        
        setSaving(true);
        try {
            await api.post('/api/timelogs', {
                ...newLog,
                hours: parseFloat(newLog.hours)
            });
            toast.success('Time logged successfully');
            setNewLog({ projectId: '', description: '', hours: '' });
            fetchData();
        } catch (error) {
            toast.error('Failed to log time');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this log?')) return;
        try {
            await api.delete(`/api/timelogs/${id}`);
            toast.success('Deleted successfully');
            fetchData();
        } catch (error) {
            toast.error('Failed to delete');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Time Tracking</h1>
                    <p className="text-gray-500 text-sm">Log your daily work hours and manage project allocations.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-xl transition-all border border-gray-100 text-sm font-medium">
                        <Download className="w-4 h-4" />
                        Export Report
                    </button>
                    <button className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl transition-all shadow-md shadow-indigo-100 font-semibold text-sm">
                        <Plus className="w-4 h-4" />
                        Log Time
                    </button>
                </div>
            </div>

            {/* Week Navigation & Stats */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div className="flex items-center bg-gray-50 rounded-xl p-1 border border-gray-100">
                        <button 
                            onClick={handlePreviousWeek}
                            className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all"
                        >
                            <ChevronLeft className="w-4 h-4 text-gray-400" />
                        </button>
                        <span className="px-4 text-sm font-bold text-gray-700">{selectedWeekDisplay}</span>
                        <button 
                            onClick={handleNextWeek}
                            className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all"
                        >
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                        </button>
                    </div>
                    <button 
                        onClick={handleGoToCurrent}
                        className="text-indigo-600 font-bold text-xs uppercase tracking-widest hover:underline"
                    >
                        Go to Current Week
                    </button>
                </div>

                <div className="flex gap-8">
                    <div className="flex flex-col items-center md:items-end">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Total This Week</span>
                        <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-indigo-500" />
                            <span className="text-2xl font-black text-gray-900">{totalHours.toFixed(1)}h</span>
                        </div>
                    </div>
                    <div className="flex flex-col items-center md:items-end">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Estimated Value</span>
                        <div className="flex items-center gap-2">
                            <span className="text-2xl font-black text-green-600">${billableAmount.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Time Entry Form Preview (Compact) */}
            <div className="bg-indigo-600 rounded-2xl p-6 text-white shadow-xl shadow-indigo-100">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                        <Clock className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold">Quick Log Activity</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-80">Project</label>
                        <select 
                            value={newLog.projectId}
                            onChange={(e) => setNewLog({ ...newLog, projectId: e.target.value })}
                            className="w-full bg-white/10 border-white/20 rounded-xl py-2 px-3 text-sm focus:ring-2 focus:ring-white/50 text-white outline-none"
                        >
                            <option value="" className="text-gray-900">Select Project</option>
                            {projects.map(p => <option key={p._id} value={p._id} className="text-gray-900">{p.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1.5 flex-1 md:col-span-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-80">Activity / Task</label>
                        <input 
                            value={newLog.description}
                            onChange={(e) => setNewLog({ ...newLog, description: e.target.value })}
                            className="w-full bg-white/10 border-white/20 rounded-xl py-2 px-3 text-sm focus:ring-2 focus:ring-white/50 text-white outline-none placeholder:text-white/40" 
                            placeholder="What did you work on?" 
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-80">Hours</label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="number"
                                step="0.5"
                                value={newLog.hours}
                                onChange={(e) => setNewLog({ ...newLog, hours: e.target.value })}
                                className="w-full bg-white/10 border-white/20 rounded-xl py-2 px-3 text-sm focus:ring-2 focus:ring-white/50 text-white outline-none" 
                                placeholder="0.0" 
                            />
                            <button 
                                onClick={handleSubmit}
                                disabled={saving}
                                className="bg-white text-indigo-600 p-2.5 rounded-xl hover:bg-white/90 transition-all disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Entries Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                    <h3 className="font-bold text-gray-800">Recent Logs</h3>
                    <div className="flex items-center gap-2">
                        <button className="p-2 text-gray-400 hover:bg-gray-50 rounded-lg">
                            <Filter className="w-4 h-4" />
                        </button>
                    </div>
                </div>
                <div className="divide-y divide-gray-50 min-h-[200px] relative">
                    {loading && (
                        <div className="absolute inset-0 bg-white/50 flex items-center justify-center z-10">
                            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                        </div>
                    )}
                    
                    {logs.length === 0 && !loading ? (
                        <div className="p-12 text-center">
                            <Clock className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                            <p className="text-gray-400 font-medium">No time logs found for this period.</p>
                        </div>
                    ) : (
                        logs.map((entry) => (
                            <div key={entry._id} className="p-4 hover:bg-gray-50/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 group">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all overflow-hidden">
                                        {entry.userId?.photoUrl ? (
                                            <img src={entry.userId.photoUrl} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                            <Briefcase className="w-5 h-5" />
                                        )}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 text-sm">{entry.description || (entry.taskId?.title || 'General Work')}</h4>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">{entry.projectId?.name || 'No Project'}</p>
                                            <span className="text-[10px] text-gray-300">•</span>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{entry.userId?.name}</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-8">
                                    <div className="flex flex-col items-center md:items-end">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Date</span>
                                        <span className="text-xs font-medium text-gray-700">{format(new Date(entry.startTime), 'MMM dd')}</span>
                                    </div>
                                    <div className="flex flex-col items-center md:items-end w-16">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hours</span>
                                        <span className="text-sm font-black text-gray-900">{(entry.durationMinutes / 60).toFixed(1)}h</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={clsx(
                                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter",
                                            entry.status === 'approved' ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600"
                                        )}>
                                            {entry.status || 'logged'}
                                        </span>
                                        <button 
                                            onClick={() => handleDelete(entry._id)}
                                            className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
