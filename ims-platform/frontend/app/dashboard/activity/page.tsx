'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../../lib/auth-context';
import api from '../../../lib/api';
import { getSocket } from '../../../lib/socket';
import {
    Clock, RefreshCw, Filter,
    FileText, User, ShoppingBag,
    CheckCircle, AlertTriangle, Trash2,
    Calendar, Briefcase, Zap, Info,
    Shield, Settings, Search, X, Check,
    MessageSquare, AlertCircle, CheckSquare, Bell
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton from '../../../components/Skeleton';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface ActivityLog {
    _id: string;
    eventType: string;
    triggeredBy: {
        name: string;
        photoUrl?: string;
        email: string;
        role: string;
    } | null;
    description: string;
    metadata: any;
    timestamp: string;
    status: string;
    isNotification?: boolean;
    isRead?: boolean;
    title?: string;
}

const EVENT_ICONS: Record<string, any> = {
    project_assigned: Briefcase,
    project_completed: CheckCircle,
    project_archived: Trash2,
    task_assigned: CheckSquare,
    task_completed: CheckCircle,
    task_escalated: AlertTriangle,
    client_converted: Zap,
    client_created: User,
    invoice_created: FileText,
    invoice_sent: ShoppingBag,
    salary_generated: (props: any) => (
        <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" x2="12" y1="2" y2="22" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
    ),
    attendance_late: Clock,
    opportunity_deleted: Trash2,
    message_received: MessageSquare,
    system_alert: AlertCircle,
    default: Info
};

function AccessManagementModal({ onClose }: { onClose: () => void }) {
    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [updating, setUpdating] = useState<string | null>(null);

    const fetchUsers = async () => {
        try {
            const { data } = await api.get('/api/users');
            setUsers(data.users);
        } catch (err) {
            toast.error('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchUsers(); }, []);

    const toggleAccess = async (userId: string, currentStatus: boolean) => {
        setUpdating(userId);
        try {
            await api.put('/api/activity/access', { userId, canViewActivity: !currentStatus });
            setUsers(prev => prev.map(u => u._id === userId ? { ...u, canViewActivity: !currentStatus } : u));
            toast.success('Access updated successfully');
        } catch (err) {
            toast.error('Failed to update access');
        } finally {
            setUpdating(null);
        }
    };

    const filteredUsers = users.filter(u =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]"
            >
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Activity Feed Access</h2>
                        <p className="text-sm text-gray-500">Manage who can view system activities.</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors">
                        <X className="w-5 h-5 text-gray-400" />
                    </button>
                </div>

                <div className="p-4 border-b border-gray-100">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search users..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3 p-2">
                                <Skeleton variant="circular" width={32} height={32} />
                                <div className="flex-1 space-y-1">
                                    <Skeleton variant="text" width="40%" />
                                    <Skeleton variant="text" width="60%" />
                                </div>
                            </div>
                        ))
                    ) : filteredUsers.length === 0 ? (
                        <div className="text-center py-8">
                            <p className="text-sm text-gray-500">No users found.</p>
                        </div>
                    ) : (
                        filteredUsers.map(u => (
                            <div key={u._id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-2xl transition-colors group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center font-bold text-indigo-600 text-xs">
                                        {u.photoUrl ? <img src={u.photoUrl} className="w-full h-full rounded-full object-cover" /> : u.name[0].toUpperCase()}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-900">{u.name}</p>
                                        <p className="text-[10px] text-gray-400 capitalize">{u.role}</p>
                                    </div>
                                </div>

                                {u.role === 'admin' ? (
                                    <span className="text-[10px] font-bold text-indigo-500 bg-indigo-50 px-2 py-1 rounded-lg">Full Access</span>
                                ) : (
                                    <button
                                        onClick={() => toggleAccess(u._id, u.canViewActivity)}
                                        disabled={updating === u._id}
                                        className={clsx(
                                            "relative w-11 h-6 rounded-full transition-colors duration-200 outline-none focus:ring-2 focus:ring-indigo-500/20",
                                            u.canViewActivity ? "bg-indigo-500" : "bg-gray-200"
                                        )}
                                    >
                                        <span className={clsx(
                                            "absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 flex items-center justify-center",
                                            u.canViewActivity ? "translate-x-5" : "translate-x-0"
                                        )}>
                                            {updating === u._id && <RefreshCw className="w-2 h-2 animate-spin text-indigo-500" />}
                                        </span>
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>

                <div className="p-4 bg-gray-50 text-center border-t border-gray-100">
                    <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Admin Panel Settings</p>
                </div>
            </motion.div>
        </div>
    );
}

export default function ActivityFeedPage() {
    const { user } = useAuth();
    const [activities, setActivities] = useState<ActivityLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [filter, setFilter] = useState('all');
    const [showAccessModal, setShowAccessModal] = useState(false);

    const fetchActivities = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        try {
            const { data } = await api.get('/api/activity', {
                params: {
                    limit: 50,
                    eventType: filter === 'all' || filter === 'notifications' ? undefined : filter,
                    includeNotifications: filter === 'all' || filter === 'notifications' ? 'true' : 'false'
                }
            });

            let filteredData = data.logs;
            if (filter === 'notifications') {
                filteredData = filteredData.filter((log: ActivityLog) => log.isNotification);
            }

            setActivities(filteredData);
        } catch (err) {
            console.error('Failed to fetch activity feed', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [filter]);

    useEffect(() => {
        fetchActivities();

        const socket = getSocket();
        if (!socket) return;

        socket.on('activity:new', (newActivity: ActivityLog) => {
            if (filter === 'all' || newActivity.eventType === filter) {
                setActivities(prev => [newActivity, ...prev].slice(0, 50));
            }
        });

        socket.on('notification:new', (notif: any) => {
            const normalizedNotif: ActivityLog = {
                _id: notif._id,
                eventType: notif.type,
                triggeredBy: null,
                description: notif.message,
                metadata: { title: notif.title, actionUrl: notif.actionUrl, link: notif.link },
                timestamp: notif.createdAt,
                isNotification: true,
                isRead: false,
                title: notif.title,
                status: 'unread'
            };
            if (filter === 'all' || filter === 'notifications') {
                setActivities(prev => {
                    if (prev.find(x => x._id === normalizedNotif._id)) return prev;
                    return [normalizedNotif, ...prev].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 50);
                });
            }
        });

        return () => {
            socket.off('activity:new');
            socket.off('notification:new');
        };
    }, [fetchActivities, filter]);

    const markRead = async (id: string) => {
        try {
            await api.put(`/api/notifications/${id}/read`);
            setActivities(prev => prev.map(a => a._id === id ? { ...a, isRead: true } : a));
        } catch (err) {
            console.error('Failed to mark read', err);
        }
    };

    const markAllRead = async () => {
        try {
            await api.put('/api/notifications/read-all');
            setActivities(prev => prev.map(a => a.isNotification ? { ...a, isRead: true } : a));
            toast.success('All notifications marked as read');
        } catch (err) {
            console.error('Failed to mark all read', err);
        }
    };

    const getEventIcon = (type: string) => {
        const Icon = EVENT_ICONS[type] || EVENT_ICONS.default;
        return <Icon className="w-4 h-4" />;
    };

    const getIconBg = (type: string, isNotification?: boolean) => {
        if (isNotification) return 'bg-indigo-100 text-indigo-600';
        if (type.includes('deleted') || type.includes('rejected') || type.includes('escalated')) return 'bg-red-100 text-red-600';
        if (type.includes('created') || type.includes('converted') || type.includes('completed')) return 'bg-emerald-100 text-emerald-600';
        if (type.includes('assigned')) return 'bg-blue-100 text-blue-600';
        if (type.includes('invoice')) return 'bg-amber-100 text-amber-600';
        return 'bg-gray-100 text-gray-600';
    };

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: { staggerChildren: 0.05 }
        }
    };

    const itemVariants: any = {
        hidden: { opacity: 0, x: -20 },
        show: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 260, damping: 20 } }
    };

    return (
        <div className="max-w-5xl mx-auto px-4 py-8">
            <AnimatePresence>
                {showAccessModal && (
                    <AccessManagementModal onClose={() => setShowAccessModal(false)} />
                )}
            </AnimatePresence>

            <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Enterprise Pulse</h1>
                    <p className="text-gray-500 mt-1">Real-time workspace activity and personal alerts.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {user?.role === 'admin' && (
                        <button
                            onClick={() => setShowAccessModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 font-bold text-sm transition-all shadow-sm shadow-indigo-100"
                        >
                            <Shield className="w-4 h-4" />
                            Manage Access
                        </button>
                    )}

                    {filter === 'notifications' && (
                        <button
                            onClick={markAllRead}
                            className="text-xs font-bold text-gray-600 hover:bg-gray-100 px-3 py-2 rounded-xl transition-all"
                        >
                            Mark All Read
                        </button>
                    )}

                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <select
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-9 pr-6 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer min-w-[170px]"
                        >
                            <option value="all">All Pulse Feed</option>
                            <option value="notifications">My Notifications</option>
                            <option value="project_assigned">Projects</option>
                            <option value="task_assigned">Tasks</option>
                            <option value="invoice_created">Finance</option>
                        </select>
                    </div>

                    <button
                        onClick={() => fetchActivities(true)}
                        disabled={refreshing}
                        className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition-all active:scale-95 disabled:opacity-50"
                    >
                        <RefreshCw className={clsx("w-4 h-4", refreshing && "animate-spin")} />
                    </button>
                </div>
            </div>

            <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-4 relative">
                <div className="absolute left-6 top-0 bottom-0 w-px bg-gray-100 -z-10" />

                {loading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="flex gap-4 p-1">
                            <Skeleton variant="circular" width={48} height={48} />
                            <div className="flex-1 space-y-2 py-2">
                                <Skeleton variant="text" width="40%" height={16} />
                                <Skeleton variant="text" width="60%" height={14} />
                            </div>
                        </div>
                    ))
                ) : activities.length === 0 ? (
                    <div className="card p-16 text-center bg-white border border-gray-100 rounded-3xl shadow-sm">
                        <div className="w-20 h-20 bg-gray-50 text-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Zap className="w-10 h-10" />
                        </div>
                        <h3 className="text-gray-900 font-bold text-xl">Pulse is quiet</h3>
                        <p className="text-gray-500 mt-2 max-w-xs mx-auto">No recent activities or notifications match your current selection.</p>
                    </div>
                ) : (
                    <AnimatePresence mode="popLayout">
                        {activities.map((activity) => (
                            <motion.div
                                key={activity._id}
                                variants={itemVariants}
                                layout
                                initial="hidden"
                                animate="show"
                                exit={{ opacity: 0, x: 20 }}
                                className={clsx(
                                    "flex gap-4 group relative",
                                    activity.isNotification && !activity.isRead && "z-10"
                                )}
                            >
                                <div className="flex-shrink-0 relative">
                                    <div className={clsx(
                                        "w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden transition-all duration-300 ring-4 ring-white",
                                        activity.isNotification && !activity.isRead ? "bg-indigo-500 shadow-lg shadow-indigo-200 scale-110" : "bg-white border border-gray-100 shadow-sm"
                                    )}>
                                        {activity.triggeredBy?.photoUrl ? (
                                            <img src={activity.triggeredBy.photoUrl} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                            <span className={clsx("font-bold text-sm", activity.isNotification && !activity.isRead ? "text-white" : "text-gray-400")}>
                                                {activity.isNotification ? <Bell className="w-5 h-5" /> : (activity.triggeredBy?.name?.[0]?.toUpperCase() || '?')}
                                            </span>
                                        )}
                                    </div>
                                    <div className={clsx(
                                        "absolute -bottom-1 -right-1 w-6 h-6 rounded-lg border-2 border-white flex items-center justify-center shadow-sm z-20",
                                        getIconBg(activity.eventType, activity.isNotification)
                                    )}>
                                        {getEventIcon(activity.eventType)}
                                    </div>
                                </div>

                                <div className={clsx(
                                    "flex-1 p-5 rounded-3xl transition-all duration-300 border",
                                    activity.isNotification && !activity.isRead
                                        ? "bg-white border-indigo-200 shadow-xl shadow-indigo-50/50 ring-1 ring-indigo-50"
                                        : "bg-white border-gray-100 hover:border-indigo-200 hover:shadow-lg hover:shadow-gray-50"
                                )}>
                                    <div className="flex justify-between items-start gap-4">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500/70">
                                                    {activity.isNotification ? 'Personal Notification' : 'System Activity'}
                                                </span>
                                                <span className="text-[10px] text-gray-300">•</span>
                                                <span className="text-[10px] font-bold text-gray-400">
                                                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                                                </span>
                                            </div>

                                            <h3 className="text-gray-900 font-extrabold text-base leading-snug">
                                                {activity.isNotification ? activity.title : (
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <span className="text-indigo-600 underline decoration-indigo-200 underline-offset-2 decoration-2 cursor-pointer">{activity.triggeredBy?.name || 'System'}</span>
                                                        <span className="font-medium text-gray-700">{activity.description.replace(activity.triggeredBy?.name || '', '').trim()}</span>
                                                    </div>
                                                )}
                                            </h3>

                                            {activity.isNotification && (
                                                <p className="text-gray-500 text-sm mt-1.5 leading-relaxed font-medium">{activity.description}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-50">
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                                                <Settings className="w-3 h-3" />
                                                {activity.eventType.replace(/_/g, ' ')}
                                            </div>
                                            {activity.metadata?.projectName && (
                                                <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-400 uppercase tracking-wide">
                                                    <Briefcase className="w-3 h-3" />
                                                    {activity.metadata.projectName}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {activity.isNotification && !activity.isRead && (
                                                <button
                                                    onClick={() => markRead(activity._id)}
                                                    className="px-3 py-1.5 bg-indigo-500 text-white text-[10px] font-black rounded-xl hover:bg-indigo-600 transition-all shadow-md shadow-indigo-100 active:scale-95"
                                                >
                                                    MARK READ
                                                </button>
                                            )}
                                            {(activity.metadata?.actionUrl || activity.metadata?.link) && (
                                                <Link
                                                    href={activity.metadata.actionUrl || activity.metadata.link}
                                                    className="px-3 py-1.5 bg-gray-50 text-gray-600 text-[10px] font-black rounded-xl hover:bg-gray-100 transition-all active:scale-95"
                                                >
                                                    VIEW
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {activity.isNotification && !activity.isRead && (
                                    <div className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-4 h-4 bg-indigo-500 rounded-full border-4 border-white shadow-lg animate-pulse z-20" />
                                )}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                )}
            </motion.div>
        </div>
    );
}
