'use client';



import { useEffect, useState } from 'react';
import { useAuth } from '../../lib/auth-context';
import api from '../../lib/api';
import {
    Users, FolderKanban, CheckSquare, Calendar,
    TrendingUp, DollarSign, AlertCircle, Zap, Settings as SettingsIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton, { SkeletonStatsCard, SkeletonChart } from '../../components/Skeleton';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts';
import { useSettings } from '../../lib/settings-context';
import Link from 'next/link';
import EmployeeDashboard from '../../components/dashboard/EmployeeDashboard';
import RecentProjects from '../../components/dashboard/RecentProjects';

interface DashboardStats {
    employees: { total: number; active: number };
    projects: { total: number; active: number };
    tasks: { total: number; pending: number };
    attendance: { today: number; rate: number };
    clients: { total: number };
    salary: { pendingThisMonth: number };
}

const STAT_CARDS = [
    { key: 'employees', label: 'Total Employees', icon: Users, color: 'from-blue-500 to-cyan-500', bg: 'bg-blue-50', iconColor: 'text-blue-600' },
    { key: 'projects', label: 'Active Projects', icon: FolderKanban, color: 'from-indigo-500 to-purple-500', bg: 'bg-indigo-50', iconColor: 'text-indigo-600' },
    { key: 'tasks', label: 'Pending Tasks', icon: CheckSquare, color: 'from-amber-500 to-orange-500', bg: 'bg-amber-50', iconColor: 'text-amber-600' },
    { key: 'attendance', label: "Present Today", icon: Calendar, color: 'from-emerald-500 to-teal-500', bg: 'bg-emerald-50', iconColor: 'text-emerald-600' },
];



function AIInsightWrapper() {
    const [insight, setInsight] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/api/ai/dashboard')
            .then(({ data }) => setInsight(data.insight))
            .catch(() => setInsight('Failed to load AI insights. Check your API configuration.'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="space-y-2 mt-2">
                <Skeleton variant="text" width="100%" height={12} />
                <Skeleton variant="text" width="80%" height={12} />
            </div>
        );
    }

    return (
        <p className="text-sm text-gray-700 leading-relaxed mt-1">
            {insight}
        </p>
    );
}

export default function DashboardPage() {
    const { user } = useAuth();
    const { settings } = useSettings();
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [chartData, setChartData] = useState<any[]>([]);
    const [recentProjects, setRecentProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchingTrends, setFetchingTrends] = useState(false);
    const [fetchingProjects, setFetchingProjects] = useState(true);
    const [error, setError] = useState('');
    const [range, setRange] = useState('7');
    const [grouping, setGrouping] = useState('weekly');

    const isAdmin = user?.role === 'admin' || user?.roles?.includes('admin');

    const unconfiguredServices = [
        { label: 'Email Automation', key: 'email', isConfigured: settings?.lastEmailTestStatus === 'success' },
        { label: 'AI Insights', key: 'ai', isConfigured: settings?.aiProvider !== 'none' && settings?.lastAiTestStatus === 'success' },
        {
            label: 'Google Drive Storage',
            key: 'storage',
            isConfigured: settings?.storageMode === 'cloudinary' || (settings?.storageMode === 'google_drive' && settings?.lastStorageTestStatus === 'success')
        }
    ].filter(s => !s.isConfigured);

    useEffect(() => {
        if (!isAdmin) return;
        setFetchingProjects(true);
        api.get('/api/projects?limit=5')
            .then((res) => setRecentProjects(res.data.projects || []))
            .catch(() => {})
            .finally(() => setFetchingProjects(false));
    }, [isAdmin]);

    useEffect(() => {
        if (!isAdmin) return;
        setFetchingTrends(true);
        api.get(`/api/hrms/weekly-trends?range=${range}&grouping=${grouping}`)
            .then((res) => setChartData(res.data))
            .catch(() => setError('Failed to load chart data'))
            .finally(() => setFetchingTrends(false));
    }, [range, grouping, isAdmin]);

    useEffect(() => {
        if (!isAdmin) return;
        setLoading(true);
        api.get('/api/hrms/dashboard')
            .then((res) => setStats(res.data))
            .catch(() => setError('Failed to load dashboard stats'))
            .finally(() => setLoading(false));
    }, [isAdmin]);

    if (!isAdmin) {
        return <EmployeeDashboard userName={user?.name} />;
    }

    const getStatValue = (key: string) => {
        if (!stats) return '—';
        switch (key) {
            case 'employees': return stats.employees?.active ?? '—';
            case 'projects': return stats.projects?.active ?? '—';
            case 'tasks': return stats.tasks?.pending ?? '—';
            case 'attendance': return `${stats.attendance?.today ?? '—'}`;
            default: return '—';
        }
    };

    const getSubText = (key: string) => {
        if (!stats) return '';
        switch (key) {
            case 'employees': return `of ${stats.employees?.total} total`;
            case 'projects': return `of ${stats.projects?.total} total`;
            case 'tasks': return 'need attention';
            case 'attendance': return `${stats.attendance?.rate ?? 0}% rate`;
            default: return '';
        }
    };

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Dashboard</h1>
                <p className="page-subtitle">Welcome back, {user?.name?.split(' ')[0]}! Here&apos;s what&apos;s happening.</p>
            </div>

            {error && (
                <div className="flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 text-sm">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {error} — showing cached data
                </div>
            )}

            {user?.role === 'admin' && unconfiguredServices.length > 0 && (
                <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-6 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <SettingsIcon className="w-24 h-24 text-indigo-600 rotate-12" />
                    </div>
                    <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-200">
                                <Zap className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h3 className="font-bold text-indigo-900 leading-tight">Complete System Setup</h3>
                                <p className="text-xs text-indigo-700 mt-1 max-w-lg">
                                    To unlock full capabilities like automated reporting, AI analysis, and cloud storage, please configure:
                                    <span className="font-semibold px-2">
                                        {unconfiguredServices.map(s => s.label).join(', ')}
                                    </span>
                                </p>
                            </div>
                        </div>
                        <Link href="/dashboard/settings/global-configs" className="btn-primary whitespace-nowrap bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200">
                            Configure Now
                        </Link>
                    </div>
                </div>
            )}

            {/* Stat cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                        <SkeletonStatsCard key={i} />
                    ))
                ) : (
                    STAT_CARDS.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div key={item.key} className="stat-card group hover:shadow-md transition-shadow">
                                <div className={`stat-icon ${item.bg}`}>
                                    <Icon className={`w-6 h-6 ${item.iconColor}`} />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-gray-900">{getStatValue(item.key)}</p>
                                    <p className="text-sm text-gray-500 font-medium">{item.label}</p>
                                    <p className="text-xs text-gray-400 mt-0.5">{getSubText(item.key)}</p>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* AI Insights Card */}
            {settings?.aiProvider !== 'none' && (
                <div className="card p-5 mb-6 border-l-4 border-l-purple-500 bg-gradient-to-r from-white to-purple-50/30">
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                            <Zap className="w-5 h-5 text-purple-600" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-bold text-gray-900">AI Organizational Health Summary</h3>
                                <span className="text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">Beta</span>
                            </div>
                            <AIInsightWrapper />
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4 mt-8">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Activity Analytics</h3>
                    <p className="text-sm text-gray-500">Track project and task velocity</p>
                </div>
                <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-gray-200 shadow-sm">
                    <select 
                        value={range}
                        onChange={(e) => setRange(e.target.value)}
                        className="text-xs font-semibold bg-transparent border-none focus:ring-0 text-gray-600 px-2 cursor-pointer"
                    >
                        <option value="7">Last 7 Days</option>
                        <option value="30">Last 30 Days</option>
                        <option value="90">Last 90 Days</option>
                        <option value="all">All Time</option>
                    </select>
                    <div className="w-px h-4 bg-gray-200" />
                    <div className="flex items-center gap-1 p-0.5 bg-gray-50 rounded-lg">
                        <button 
                            onClick={() => setGrouping('daily')}
                            className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all ${grouping === 'daily' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                            Daily
                        </button>
                        <button 
                            onClick={() => setGrouping('weekly')}
                            className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all ${grouping === 'weekly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                            Weekly
                        </button>
                        <button 
                            onClick={() => setGrouping('monthly')}
                            className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all ${grouping === 'monthly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                            Monthly
                        </button>
                    </div>
                </div>
            </div>

            {/* Charts */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-4"
            >
                {loading || fetchingTrends ? (
                    <>
                        <SkeletonChart />
                        <SkeletonChart />
                    </>
                ) : (
                    <>
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.98 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            viewport={{ once: true }}
                            className="card p-5"
                        >
                            <h3 className="font-semibold text-gray-900 mb-4 capitalize">{grouping} Activity</h3>
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="colorProjects" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorTasks" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.15} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)', fontSize: 13 }} />
                                    <Area type="monotone" dataKey="projects" stroke="#6366f1" strokeWidth={2} fill="url(#colorProjects)" name="Projects" />
                                    <Area type="monotone" dataKey="tasks" stroke="#8b5cf6" strokeWidth={2} fill="url(#colorTasks)" name="Tasks" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </motion.div>

                        <motion.div 
                            initial={{ opacity: 0, scale: 0.98 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                            className="card p-5"
                        >
                            <h3 className="font-semibold text-gray-900 mb-4 capitalize">Tasks by {grouping === 'weekly' ? 'Week' : 'Day'}</h3>
                            <ResponsiveContainer width="100%" height={220}>
                                <BarChart data={chartData} barSize={28}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)', fontSize: 13 }} />
                                    <Bar dataKey="tasks" fill="#6366f1" radius={[6, 6, 0, 0]} name="Tasks" />
                                </BarChart>
                            </ResponsiveContainer>
                        </motion.div>
                    </>
                )}
            </motion.div>

            {/* Recent Projects */}
            {!loading && (
                <div className="mt-6">
                    <RecentProjects projects={recentProjects} loading={fetchingProjects} />
                </div>
            )}
        </div>
    );
}
