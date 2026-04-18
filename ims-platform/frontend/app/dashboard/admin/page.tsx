'use client';



import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import api from '@/lib/api';
import {
    Loader2, AlertCircle, TrendingUp, DollarSign, Users,
    FolderKanban, CheckSquare, Target, Activity, Building2, Sparkles
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar,
    PieChart, Pie, Cell, Legend
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CEODashboard() {
    const { user, isLoading: authLoading } = useAuth();
    const router = useRouter();
    const [stats, setStats] = useState<any>(null);
    const [insights, setInsights] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [insightsLoading, setInsightsLoading] = useState(true);
    const [taskVelocity, setTaskVelocity] = useState<any[]>([]);
    const [projectHealth, setProjectHealth] = useState<any[]>([]);
    const [ceoInsights, setCeoInsights] = useState<any>(null);
    const [prevMonthProjects, setPrevMonthProjects] = useState<number>(0);

    useEffect(() => {
        if (!authLoading && user && !['admin', 'manager'].includes(user.role)) {
            router.push('/dashboard');
        }
    }, [user, authLoading, router]);

    useEffect(() => {
        Promise.all([
            api.get('/api/hrms/dashboard'),
            api.get('/api/tasks', { params: { limit: 500 } }),
            api.get('/api/projects', { params: { limit: 200 } }),
            api.get('/api/hrms/ceo-insights'),
        ]).then(([{ data: dash }, { data: taskData }, { data: projData }, { data: insightsData }]) => {
            setStats(dash);
            setCeoInsights(insightsData);
            // Calculate month-over-month changes for Active Projects
            const prevActive = insightsData?.taskVelocity ? (dash?.projects?.total || 0) - (dash?.projects?.active || 0) : 0;
            setPrevMonthProjects(dash?.projects?.prevMonthActive ?? 0);

            // Build task velocity from real task statuses (fallback if ceoInsights fails)
            const tasks = taskData.tasks || [];
            const statusMap: Record<string, number> = { 'todo': 0, 'in_progress': 0, 'in_review': 0, 'done': 0 };
            tasks.forEach((t: any) => { if (statusMap[t.status] !== undefined) statusMap[t.status]++; });

            // Preference for backend aggregated data
            if (insightsData.taskVelocity) {
                const colors: Record<string, string> = {
                    'To Do': '#94a3b8',
                    'In Progress': '#6366f1',
                    'In Review': '#f59e0b',
                    'Done': '#10b981'
                };
                const transformed = insightsData.taskVelocity.map((v: any) => ({
                    ...v,
                    count: (v.completed || 0) + (v.added || 0),
                    color: colors[v.name] || '#6366f1'
                }));
                setTaskVelocity(transformed);
            } else {
                setTaskVelocity([
                    { name: 'To Do', count: statusMap['todo'], color: '#94a3b8' },
                    { name: 'In Progress', count: statusMap['in_progress'], color: '#6366f1' },
                    { name: 'In Review', count: statusMap['in_review'], color: '#f59e0b' },
                    { name: 'Done', count: statusMap['done'], color: '#10b981' },
                ]);
            }

            // Build project health from real project statuses
            const projects = projData.projects || [];
            const pMap: Record<string, number> = { 'in_progress': 0, 'planning': 0, 'on_hold': 0, 'completed': 0 };
            projects.forEach((p: any) => { const k = p.status?.toLowerCase().replace(' ', '_'); if (pMap[k] !== undefined) pMap[k]++; });
            setProjectHealth([
                { name: 'In Progress', value: pMap['in_progress'] || 0, color: '#10b981' },
                { name: 'Planning', value: pMap['planning'] || 0, color: '#6366f1' },
                { name: 'On Hold', value: pMap['on_hold'] || 0, color: '#f59e0b' },
                { name: 'Completed', value: pMap['completed'] || 0, color: '#94a3b8' },
            ]);
        }).catch(() => { }).finally(() => setLoading(false));

        api.get('/api/ai/insights')
            .then(({ data }) => setInsights(data.insight))
            .catch(() => setInsights('Failed to load AI Insights.'))
            .finally(() => setInsightsLoading(false));
    }, []);



    const TEAM_VELOCITY = taskVelocity.length > 0 ? taskVelocity : [
        { name: 'To Do', count: 0, color: '#94a3b8' },
        { name: 'In Progress', count: 0, color: '#6366f1' },
        { name: 'In Review', count: 0, color: '#f59e0b' },
        { name: 'Done', count: 0, color: '#10b981' },
    ];

    const PROJECT_HEALTH = projectHealth.length > 0 ? projectHealth : [
        { name: 'In Progress', value: 0, color: '#10b981' },
        { name: 'Planning', value: 0, color: '#6366f1' },
    ];

    if (loading || authLoading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
        );
    }

    if (!user || !['admin', 'manager'].includes(user.role)) return null;

    return (
        <div className="space-y-6">
            <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="page-header flex items-center justify-between p-8 rounded-3xl text-white shadow-2xl mb-8 relative overflow-hidden group hover:shadow-indigo-500/20 transition-all duration-500"
                style={{ 
                    background: 'radial-gradient(circle at top right, #4f46e5, #312e81), radial-gradient(circle at bottom left, #1e1b4b, #000000)',
                    backgroundBlendMode: 'screen'
                }}
            >
                {/* Animated background elements */}
                <motion.div 
                    animate={{ 
                        scale: [1, 1.2, 1],
                        opacity: [0.05, 0.1, 0.05],
                        rotate: [0, 90, 0]
                    }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="absolute top-0 right-0 -mr-16 -mt-16 w-96 h-96 rounded-full bg-white blur-3xl"
                />
                <motion.div 
                    animate={{ 
                        scale: [1, 1.3, 1],
                        opacity: [0.1, 0.2, 0.1]
                    }}
                    transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute bottom-0 left-0 -ml-16 -mb-16 w-80 h-80 rounded-full bg-indigo-500 blur-3xl"
                />

                <div className="relative z-10">
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2, duration: 0.5 }}
                    >
                        <h1 className="text-4xl font-black mb-2 tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-indigo-100">
                            CEO Overview
                        </h1>
                        <p className="text-indigo-200 font-medium flex items-center gap-2">
                            <span className="w-8 h-[1px] bg-indigo-400/50"></span>
                            Enterprise Snapshot & Performance Matrix
                        </p>
                    </motion.div>
                </div>

                <div className="relative z-10 hidden sm:flex items-center gap-4">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4, duration: 0.5 }}
                        className="bg-white/10 px-6 py-4 rounded-2xl backdrop-blur-xl border border-white/10 shadow-inner group-hover:border-white/20 transition-all duration-300"
                    >
                        <p className="text-[10px] text-indigo-300 uppercase font-black tracking-widest mb-1 opacity-80">YTD Revenue</p>
                        <div className="flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-emerald-400" />
                            <p className="text-2xl font-black tracking-tight">₹ {(ceoInsights?.financialTrajectory?.reduce((acc: number, curr: any) => acc + curr.rev, 0) || 0).toLocaleString()}</p>
                        </div>
                    </motion.div>
                </div>
            </motion.div>

            {/* High Level KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.5 }}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                    className="card p-5 border-l-4 border-l-blue-500 hover:shadow-lg transition-all"
                >
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-semibold text-gray-500">Total Workforce</p>
                            <h3 className="text-3xl font-black text-gray-900 mt-1">{stats?.employees?.total || 0}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                            <Users className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-center text-sm">
                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> {ceoInsights?.retentionRate ?? 0}%
                        </span>
                        <span className="text-gray-400 ml-2">Retention Rate</span>
                    </div>
                </motion.div>

                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.5 }}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                    className="card p-5 border-l-4 border-l-indigo-500 hover:shadow-lg transition-all"
                >
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-semibold text-gray-500">Active Projects</p>
                            <h3 className="text-3xl font-black text-gray-900 mt-1">{stats?.projects?.active || 0}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <FolderKanban className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-center text-sm">
                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> {stats?.projects?.active > prevMonthProjects ? '+' : ''}{(stats?.projects?.active || 0) - prevMonthProjects}
                        </span>
                        <span className="text-gray-400 ml-2">from last month</span>
                    </div>
                </motion.div>

                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                    className="card p-5 border-l-4 border-l-emerald-500 hover:shadow-lg transition-all"
                >
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-semibold text-gray-500">Client Portfolio</p>
                            <h3 className="text-3xl font-black text-gray-900 mt-1">{stats?.clients?.total || 0}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                            <Building2 className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-center text-sm">
                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> {ceoInsights?.satisfactionScore ?? 0}%
                        </span>
                        <span className="text-gray-400 ml-2">Satisfaction Score</span>
                    </div>
                </motion.div>

                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4, duration: 0.5 }}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                    className="card p-5 border-l-4 border-l-amber-500 hover:shadow-lg transition-all"
                >
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-semibold text-gray-500">Pending Tasks</p>
                            <h3 className="text-3xl font-black text-gray-900 mt-1">{stats?.tasks?.pending || 0}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                            <Target className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-center text-sm">
                        <span className="text-amber-600 font-medium flex items-center gap-1">
                            <Activity className="w-3 h-3" /> Needs Attention
                        </span>
                        <span className="text-gray-400 ml-2">across pipeline</span>
                    </div>
                </motion.div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* AI Executive Summary (Spans 3 columns on Top) */}
                <div className="card p-6 lg:col-span-3 bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100">
                    <h3 className="text-lg font-bold text-indigo-900 mb-4 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-indigo-600" />
                        Gemini AI Executive Summary
                    </h3>
                    <div className="text-sm text-indigo-900/80 leading-relaxed whitespace-pre-wrap">
                        {insightsLoading ? (
                            <div className="flex items-center gap-2 text-indigo-600/60">
                                <Loader2 className="w-4 h-4 animate-spin" /> Generating insights...
                            </div>
                        ) : insights.toLowerCase().includes('unavailable') || insights.toLowerCase().includes('configure') ? (
                            <span className="text-indigo-700/70">
                                AI Insights currently unavailable.{' '}
                                <Link href="/dashboard/settings/global-configs" className="text-indigo-600 underline font-semibold hover:text-indigo-800 transition-colors">
                                    Configure your AI provider in Settings →
                                </Link>
                            </span>
                        ) : (
                            insights
                        )}
                    </div>
                </div>

                {/* Revenue Overview */}
                <div className="card p-6 lg:col-span-2">
                    <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <DollarSign className="w-5 h-5 text-emerald-500" />
                        Financial Trajectory (YTD)
                    </h3>
                    <div className="h-[300px]" role="img" aria-label="Financial Trajectory (YTD) Area Chart">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={ceoInsights?.financialTrajectory || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} tickFormatter={(val) => `₹${val / 1000}k`} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)' }}
                                    formatter={(value: number) => [`₹${value.toLocaleString()}`, undefined]}
                                />
                                <Legend verticalAlign="top" height={36} iconType="circle" />
                                <Area type="monotone" dataKey="rev" name="Gross Revenue" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
                                <Area type="monotone" dataKey="cost" name="Operating Costs" stroke="#ef4444" strokeWidth={3} fillOpacity={1} fill="url(#colorCost)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Project Health */}
                <div className="card p-6">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Portfolio Health</h3>
                    <div className="h-[250px] relative" role="img" aria-label="Portfolio Health Pie Chart">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={PROJECT_HEALTH}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={90}
                                    paddingAngle={5}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {PROJECT_HEALTH.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-3xl font-black text-gray-900">{stats?.projects?.active ?? 0}</span>
                            <span className="text-xs font-semibold text-gray-400">Total Active</span>
                        </div>
                    </div>
                    <div className="space-y-3 mt-4">
                        {PROJECT_HEALTH.map((item) => (
                            <div key={item.name} className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-2">
                                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color } as React.CSSProperties}></span>
                                    <span className="font-medium text-gray-700">{item.name}</span>
                                </div>
                                <span className="font-bold text-gray-900">{item.value}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Team Velocity */}
                <div className="card p-6 lg:col-span-3">
                    <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <CheckSquare className="w-5 h-5 text-indigo-500" />
                        Task Status Distribution (Live)
                    </h3>
                    <div className="h-[280px]" role="img" aria-label="Task Status Distribution Bar Chart">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={TEAM_VELOCITY} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    {TEAM_VELOCITY.map((entry, index) => (
                                        <linearGradient key={`gradient-${index}`} id={`barGradient-${index}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                            <stop offset="100%" stopColor={entry.color} stopOpacity={0.8} />
                                        </linearGradient>
                                    ))}
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
                                <Tooltip
                                    cursor={{ fill: '#f1f5f9', radius: 12 }}
                                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)', padding: '12px' }}
                                    itemStyle={{ fontWeight: 800, fontSize: '14px' }}
                                />
                                <Bar dataKey="count" name="Total Tasks" radius={[12, 12, 0, 0]} maxBarSize={60}>
                                    {TEAM_VELOCITY.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={`url(#barGradient-${index})`} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
}
