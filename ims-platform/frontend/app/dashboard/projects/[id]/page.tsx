'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import api from '../../../../lib/api';
import {
    ArrowLeft, FolderKanban, Plus, Users, Calendar, Tag,
    CheckSquare, Paperclip, Edit2, Loader2, MoreHorizontal,
    Clock, AlertCircle, CheckCircle2, Play, Eye, MessageSquare, Sparkles,
    Globe, ExternalLink, Building2, Trash2
} from 'lucide-react';
import clsx from 'clsx';
import Link from 'next/link';
import { format } from 'date-fns';
import FileUploadModal from '../../../../components/FileUploadModal';
import UserSelectionModal from '../../../../components/UserSelectionModal';
import CreateTaskModal from '../../../../components/CreateTaskModal';
import EditProjectModal from '../../../../components/EditProjectModal';
import TaskDetailModal from '../../../../components/TaskDetailModal';
import ConfirmModal from '../../../../components/ConfirmModal';
import { useAuth } from '../../../../lib/auth-context';
import toast from 'react-hot-toast';
import FavoriteButton from '../../../../components/FavoriteButton';

const STATUS_COLORS: Record<string, string> = {
    planning: 'badge-gray',
    in_progress: 'badge-blue',
    on_hold: 'badge-orange',
    completed: 'badge-green',
    cancelled: 'badge-red',
};

const TASK_STATUS_CONFIG: Record<string, { cls: string; icon: any; label: string }> = {
    todo: { cls: 'border-gray-200 bg-gray-50', icon: Clock, label: 'To Do' },
    in_progress: { cls: 'border-blue-200 bg-blue-50', icon: Play, label: 'In Progress' },
    in_review: { cls: 'border-amber-200 bg-amber-50', icon: Eye, label: 'In Review' },
    done: { cls: 'border-green-200 bg-green-50', icon: CheckCircle2, label: 'Done' },
};

const PRIORITY_COLORS: Record<string, string> = {
    low: 'badge-gray', medium: 'badge-blue', high: 'badge-orange', critical: 'badge-red',
};

export default function ProjectDetailPage() {
    const { id } = useParams() as { id: string };
    const router = useRouter();
    const { user } = useAuth();
    const isPrivileged = user?.role === 'admin' || user?.role === 'manager';

    const [project, setProject] = useState<any>(null);
    const [tasks, setTasks] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [notes, setNotes] = useState<any[]>([]);
    const [milestones, setMilestones] = useState<any[]>([]);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [projectLogs, setProjectLogs] = useState<any[]>([]);
    const [newNote, setNewNote] = useState('');
    const [submittingNote, setSubmittingNote] = useState(false);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'files' | 'notes' | 'milestones' | 'timelogs'>('overview');
    const [showUpload, setShowUpload] = useState(false);
    const [showAI, setShowAI] = useState(false);
    const [showAddTask, setShowAddTask] = useState(false);
    const [showEditProject, setShowEditProject] = useState(false);
    const [showMembersModal, setShowMembersModal] = useState(false);
    const [showClientsModal, setShowClientsModal] = useState(false);
    const [updatingSelection, setUpdatingSelection] = useState(false);
    const [showMilestoneForm, setShowMilestoneForm] = useState(false);
    const [selectedMilestone, setSelectedMilestone] = useState<any>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [aiInsight, setAiInsight] = useState('');
    const [loadingAI, setLoadingAI] = useState(false);
    const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
    const [confirmModal, setConfirmModal] = useState<{isOpen: boolean, type: 'milestone' | 'note', id: string | null, title: string, message: string}>({
        isOpen: false, type: 'milestone', id: null, title: '', message: ''
    });
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [editNoteContent, setEditNoteContent] = useState('');
    const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

    useEffect(() => {
        if (id === 'create') {
            router.replace('/dashboard/projects?create=true');
            return;
        }

        Promise.all([
            api.get(`/api/projects/${id}`),
            api.get(`/api/projects/${id}/tasks`),
            api.get('/api/files', { params: { relatedId: id, relatedModel: 'Project' } }),
            api.get(`/api/projects/${id}/notes`).catch(() => ({ data: { notes: [] } })),
            api.get(`/api/milestones/project/${id}`).catch(() => ({ data: { milestones: [] } })),
            api.get('/api/invoices', { params: { projectId: id } }).catch(() => ({ data: { invoices: [] } })),
            api.get('/api/timelogs', { params: { projectId: id } }).catch(() => ({ data: { logs: [] } }))
        ])
            .then(([pRes, tRes, fRes, nRes, mRes, iRes, tlRes]) => {
                const projectData = pRes.data.project;
                setProject(projectData);
                setTasks(tRes.data.tasks);
                setFiles(fRes.data.files);
                setNotes(nRes.data.notes || []);
                setMilestones(mRes.data.milestones || []);
                setInvoices(iRes.data.invoices || []);
                setProjectLogs(tlRes.data.logs || []);

                // Track Visit (Phase 6)
                api.post('/api/user-preferences/recent', {
                    recordId: id,
                    type: 'Project',
                    label: projectData.name,
                    href: `/dashboard/projects/${id}`
                }).then(() => {
                    window.dispatchEvent(new CustomEvent('recentItemsUpdated'));
                }).catch(err => console.error('Recent tracking error:', err));
            })
            .finally(() => setLoading(false));
    }, [id]);

    const onFileUploaded = (file: any) => setFiles((prev) => [file, ...prev]);

    const handleAddNote = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newNote.trim()) return;
        setSubmittingNote(true);
        try {
            const { data } = await api.post(`/api/projects/${id}/notes`, { content: newNote });
            setNotes([data.note, ...notes]);
            setNewNote('');
        } catch (error: any) {
            console.error('Failed to add note', error);
            toast.error(error?.response?.data?.error || 'Failed to add note');
        } finally {
            setSubmittingNote(false);
        }
    };

    const handleUpdateMembers = async (selectedIds: string[]) => {
        setUpdatingSelection(true);
        try {
            const { data } = await api.put(`/api/projects/${id}/members`, { memberIds: selectedIds });
            setProject(data.project);
            toast.success('Members updated');
            setShowMembersModal(false);
        } catch (error) {
            toast.error('Failed to update members');
        } finally {
            setUpdatingSelection(false);
        }
    };

    const handleUpdateClients = async (selectedIds: string[]) => {
        setUpdatingSelection(true);
        try {
            const { data } = await api.put(`/api/projects/${id}/clients`, { clientIds: selectedIds });
            setProject(data.project);
            toast.success('Clients updated');
            setShowClientsModal(false);
        } catch (error) {
            toast.error('Failed to update clients');
        } finally {
            setUpdatingSelection(false);
        }
    };

    const handleGenerateAI = async () => {
        setShowAI(true);
        if (aiInsight) return; // already loaded
        setLoadingAI(true);
        try {
            const { data } = await api.get(`/api/ai/projects/${id}/insights`);
            setAiInsight(data.insight);
        } catch (error) {
            setAiInsight("Failed to generate AI insights.");
        } finally {
            setLoadingAI(false);
        }
    };

    const handleDragStart = (e: React.DragEvent, taskId: string) => {
        setDraggingTaskId(taskId);
        e.dataTransfer.setData('taskId', taskId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = async (e: React.DragEvent, newStatus: string) => {
        e.preventDefault();
        const taskId = e.dataTransfer.getData('taskId') || draggingTaskId;
        if (!taskId) return;

        const taskToMove = tasks.find(t => t._id === taskId);
        if (!taskToMove || taskToMove.status === newStatus) return;

        // Optimistic Update
        const oldTasks = [...tasks];
        setTasks(prev => prev.map(t => t._id === taskId ? { ...t, status: newStatus } : t));

        try {
            await api.put(`/api/tasks/${taskId}`, { status: newStatus });
            toast.success(`Task moved to ${newStatus.replace('_', ' ')}`);
        } catch (error) {
            setTasks(oldTasks);
            toast.error('Failed to update task status');
        } finally {
            setDraggingTaskId(null);
        }
    };

    const handleDeleteMilestone = (mId: string) => {
        setConfirmModal({
            isOpen: true,
            type: 'milestone',
            id: mId,
            title: 'Delete Milestone',
            message: 'Are you sure you want to delete this milestone? This action cannot be undone.'
        });
    };

    const confirmDeleteMilestone = async (mId: string) => {
        try {
            await api.delete(`/api/milestones/${mId}`);
            setMilestones(prev => prev.filter(m => m._id !== mId));
            toast.success('Milestone deleted');
        } catch (error) {
            toast.error('Failed to delete milestone');
        } finally {
            setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
    };

    const handleDeleteNoteClick = (noteId: string) => {
        setConfirmModal({
            isOpen: true,
            type: 'note',
            id: noteId,
            title: 'Delete Note',
            message: 'Are you sure you want to delete this note?'
        });
    };

    const confirmDeleteNote = async (noteId: string) => {
        try {
            await api.delete(`/api/projects/${id}/notes/${noteId}`);
            setNotes(prev => prev.filter(n => n._id !== noteId));
            toast.success('Note deleted');
        } catch (error) {
            toast.error('Failed to delete note');
        } finally {
            setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
    };

    const handleUpdateNote = async (noteId: string) => {
        if (!editNoteContent.trim()) return;
        setSavingNoteId(noteId);
        try {
            const { data } = await api.put(`/api/projects/${id}/notes/${noteId}`, { content: editNoteContent });
            setNotes(prev => prev.map(n => n._id === noteId ? data.note : n));
            setEditingNoteId(null);
            toast.success('Note updated');
        } catch (error) {
            toast.error('Failed to update note');
        } finally {
            setSavingNoteId(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-32">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
        );
    }

    if (!project) {
        return (
            <div className="text-center py-32">
                <AlertCircle className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 font-medium">Project not found</p>
                <button onClick={() => router.back()} className="btn-secondary mt-4">Go Back</button>
            </div>
        );
    }

    const doneTasks = tasks.filter(t => t.status === 'done').length;
    const progressCalc = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : project.progress || 0;

    const userId = user?._id || user?.id;
    const visibleTasks = isPrivileged ? tasks : tasks.filter(t => 
        (t.assigneeId?._id || t.assigneeId) === userId
    );

    const tasksByStatus = ['todo', 'in_progress', 'in_review', 'done'].reduce<Record<string, any[]>>((acc, s) => {
        acc[s] = visibleTasks.filter(t => t.status === s);
        return acc;
    }, {});

    return (
        <div>
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-gray-400 mb-5">
                <Link href="/dashboard/projects" className="hover:text-indigo-600 transition-colors flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Projects
                </Link>
                <span>/</span>
                <span className="text-gray-700 font-medium truncate">{project.name}</span>
            </div>

            {/* Header */}
            <div className="card p-6 mb-4">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                            <FolderKanban className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 flex-wrap">
                                <h1 className="text-xl font-bold text-gray-900">{project.name}</h1>
                                <span className={clsx('badge', STATUS_COLORS[project.status] || 'badge-gray')}>
                                    {project.status?.replace('_', ' ')}
                                </span>
                                <span className={clsx('badge', PRIORITY_COLORS[project.priority] || 'badge-gray')}>
                                    {project.priority}
                                </span>
                            </div>
                            <p className="text-gray-500 text-sm mt-1">{project.description}</p>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
                        <button
                            onClick={handleGenerateAI}
                            className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
                        >
                            <Sparkles className="w-4 h-4" /> AI Insights
                        </button>
                        {(user?.role === 'admin' || user?.role === 'manager') && (
                            <button 
                                onClick={() => setShowEditProject(true)}
                                className="btn-primary"
                            >
                                <Edit2 className="w-4 h-4" />Edit
                            </button>
                        )}
                    </div>
                </div>

                {/* Progress */}
                <div className="mt-5">
                    <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-500 font-medium">Overall Progress</span>
                        <span className="font-bold text-gray-900">{progressCalc}%</span>
                    </div>
                    <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                            style={{ width: `${progressCalc}%` } as React.CSSProperties}
                        />
                    </div>
                </div>

                {/* Meta row */}
                <div className="flex flex-wrap gap-5 mt-5 text-sm text-gray-500">
                    {project.startDate && (
                        <div className="flex items-center gap-1.5">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            Start: {format(new Date(project.startDate), 'MMM d, yyyy')}
                        </div>
                    )}
                    {project.deadline && (
                        <div className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-gray-400" />
                            Deadline: {format(new Date(project.deadline), 'MMM d, yyyy')}
                        </div>
                    )}
                    <div className="flex items-center gap-1.5">
                        <CheckSquare className="w-4 h-4 text-gray-400" />
                        {isPrivileged ? (
                            <>{doneTasks}/{tasks.length} tasks done</>
                        ) : (
                            <>{visibleTasks.filter(t => t.status === 'done').length}/{visibleTasks.length} your tasks done</>
                        )}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Paperclip className="w-4 h-4 text-gray-400" />
                        {files.length} file{files.length !== 1 ? 's' : ''}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mb-4 bg-gray-100 rounded-xl p-1 w-max overflow-x-auto">
                {(['overview', 'tasks', 'milestones', 'files', 'notes', 'timelogs'] as const).map((t) => (
                    <button
                        key={t}
                        onClick={() => setActiveTab(t)}
                        className={clsx(
                            'px-5 py-1.5 rounded-lg text-sm font-medium capitalize transition-all whitespace-nowrap',
                            activeTab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                        )}
                    >
                        {t === 'timelogs' ? 'Time Logs' : t}
                        {t === 'tasks' && <span className="ml-1.5 text-xs text-gray-400">{visibleTasks.length}</span>}
                        {t === 'milestones' && <span className="ml-1.5 text-xs text-gray-400">{milestones.length}</span>}
                        {t === 'files' && <span className="ml-1.5 text-xs text-gray-400">{files.length}</span>}
                        {t === 'notes' && <span className="ml-1.5 text-xs text-gray-400">{notes.length}</span>}
                        {t === 'timelogs' && <span className="ml-1.5 text-xs text-gray-400">{projectLogs.length}</span>}
                    </button>
                ))}
            </div>

            {/* Tab: Overview */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Stats */}
                    <div className="lg:col-span-2 space-y-4">
                        {/* Financial Summary */}
                        {isPrivileged && (
                            <div className="card p-5">
                                <h3 className="font-semibold text-gray-900 mb-4 flex items-center justify-between">
                                    <span>Financial Summary</span>
                                    <Building2 className="w-4 h-4 text-gray-400" />
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="bg-gray-50 rounded-xl p-4">
                                        <p className="text-xs text-gray-500 mb-1">Total Budget</p>
                                        <p className="text-xl font-bold text-gray-900">₹{project.budget?.toLocaleString() || 0}</p>
                                    </div>
                                    <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                                        <p className="text-xs text-green-600 mb-1">Total Invoiced</p>
                                        <p className="text-xl font-bold text-green-700">₹{invoices.reduce((s, i) => s + (i.totalAmount || 0), 0).toLocaleString()}</p>
                                    </div>
                                    <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                                        <p className="text-xs text-amber-600 mb-1">Pending Milestones</p>
                                        <p className="text-xl font-bold text-amber-700">₹{milestones.filter(m => !m.completed).reduce((s, m) => s + (m.invoiceAmount || 0), 0).toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Task Breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {Object.entries(TASK_STATUS_CONFIG).map(([status, cfg]) => {
                                const Icon = cfg.icon;
                                const count = tasksByStatus[status]?.length || 0;
                                return (
                                    <div key={status} className={clsx('rounded-xl border p-3 text-center', cfg.cls)}>
                                        <Icon className="w-5 h-5 mx-auto mb-1 opacity-60" />
                                        <p className="text-2xl font-bold text-gray-900">{count}</p>
                                        <p className="text-xs text-gray-500 mt-0.5">{cfg.label}</p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Recent tasks & Overdue tasks */}
                    <div className="space-y-4">
                        {visibleTasks.filter(t => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date()).length > 0 && (
                            <div className="card p-5 border-rose-100 bg-rose-50/30">
                                <h3 className="font-semibold text-rose-900 mb-3 flex items-center gap-2">
                                    <AlertCircle className="w-5 h-5 text-rose-500" />
                                    Overdue Tasks
                                </h3>
                                <div className="space-y-2">
                                    {visibleTasks.filter(t => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date()).slice(0, 5).map((task) => {
                                        return (
                                            <div key={task._id} onClick={() => setSelectedTaskId(task._id)} className="flex items-center gap-3 py-2 border-b border-rose-100 last:border-0 cursor-pointer hover:bg-rose-50/50 rounded-lg px-2 transition-colors">
                                                <div className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0" />
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-rose-900 truncate">{task.title}</p>
                                                    <p className="text-xs text-rose-600/70 truncate">Due: {task.dueDate ? format(new Date(task.dueDate), 'MMM d, yyyy') : 'No due date'}</p>
                                                </div>
                                                <span className="text-xs font-bold text-rose-700 bg-rose-100 px-2 py-1 rounded-md">View / Reassign</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {visibleTasks.slice(0, 5).length > 0 && (
                            <div className="card p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="font-semibold text-gray-900">Recent Tasks</h3>
                                    <button onClick={() => setActiveTab('tasks')} className="text-xs text-indigo-600 hover:underline">View all</button>
                                </div>
                                <div className="space-y-2">
                                    {visibleTasks.slice(0, 5).map((task) => {
                                        const cfg = TASK_STATUS_CONFIG[task.status] || TASK_STATUS_CONFIG.todo;
                                        const Icon = cfg.icon;
                                        return (
                                            <div key={task._id} onClick={() => setSelectedTaskId(task._id)} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded-lg px-2 transition-colors">
                                                <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                                <p className="flex-1 text-sm text-gray-700 truncate">{task.title}</p>
                                                <span className={clsx('badge', PRIORITY_COLORS[task.priority] || 'badge-gray')}>{task.priority}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>


                    {/* Sidebar: CRM Link + Members + Tags */}
                    <div className="space-y-4">
                        {/* CRM Link (Phase 12 Integration) */}
                        {project.opportunityId && (
                            <div className="card p-5 border-indigo-100 bg-indigo-50/30">
                                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-indigo-500" />
                                    CRM Context
                                </h3>
                                <div className="space-y-3">
                                    <div className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                                        <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">Origin Opportunity</p>
                                        <p className="text-sm font-semibold text-gray-900 truncate">{typeof project.opportunityId === 'object' ? project.opportunityId.title : 'Linked Deal'}</p>
                                        <Link
                                            href={`/dashboard/sales/opportunities?id=${typeof project.opportunityId === 'object' ? project.opportunityId._id : project.opportunityId}`}
                                            className="text-xs text-indigo-600 hover:underline flex items-center gap-1 mt-2"
                                        >
                                            View Sales Pipeline <ExternalLink className="w-3 h-3" />
                                        </Link>
                                    </div>
                                    {project.accountId && (
                                        <div className="flex items-center gap-3 px-1">
                                            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                                                <Building2 className="w-4 h-4 text-indigo-600" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs text-gray-500">Account</p>
                                                <p className="text-sm font-medium text-gray-900 truncate">{typeof project.accountId === 'object' ? (project.accountId as any).companyName : 'Linked Account'}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="card p-5">
                            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                <Users className="w-4 h-4 text-indigo-500" />
                                Members <span className="text-gray-400 text-sm font-normal">({project.memberIds?.length || 0})</span>
                            </h3>
                            <div className="space-y-2.5">
                                {(project.memberIds || []).map((m: any) => (
                                    <div key={m._id} className="flex items-center justify-between group/m">
                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center flex-shrink-0">
                                                {m.photoUrl
                                                    ? <img src={m.photoUrl} className="w-full h-full rounded-full object-cover" alt="" />
                                                    : <span className="text-white text-xs font-bold">{m.name?.[0]?.toUpperCase()}</span>
                                                }
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">{m.name}</p>
                                                <p className="text-xs text-gray-400 truncate capitalize">{m.role}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {(user?.role === 'admin' || user?.role === 'manager') && (
                                <button
                                    onClick={() => setShowMembersModal(true)}
                                    className="mt-3 w-full py-2 text-xs text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center justify-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Manage Members
                                </button>
                            )}
                        </div>

                        {/* Clients Section */}
                        {isPrivileged && (
                            <div className="card p-5">
                                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    <Building2 className="w-4 h-4 text-amber-500" />
                                    Clients <span className="text-gray-400 text-sm font-normal">({project.clientIds?.length || 0})</span>
                                </h3>
                                <div className="space-y-2.5">
                                    {(project.clientIds || []).map((c: any) => (
                                        <div key={c._id} className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                                                <Building2 className="w-4 h-4 text-amber-600" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-medium text-gray-900 truncate">{c.name}</p>
                                                <p className="text-xs text-gray-400 truncate">{c.company || 'Individual Client'}</p>
                                            </div>
                                        </div>
                                    ))}
                                    {(!project.clientIds || project.clientIds.length === 0) && (
                                        <p className="text-xs text-gray-400 italic">No clients linked</p>
                                    )}
                                </div>
                                {(user?.role === 'admin' || user?.role === 'manager') && (
                                    <button
                                        onClick={() => setShowClientsModal(true)}
                                        className="mt-3 w-full py-2 text-xs text-amber-600 hover:bg-amber-50 rounded-lg transition-colors flex items-center justify-center gap-1"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Manage Clients
                                    </button>
                                )}
                            </div>
                        )}

                        {project.tags?.length > 0 && (
                            <div className="card p-5">
                                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    <Tag className="w-4 h-4 text-indigo-500" />
                                    Tags
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {project.tags.map((tag: string) => (
                                        <span key={tag} className="badge badge-blue">{tag}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Tab: Tasks */}
            {activeTab === 'tasks' && (
                <div>
                    <div className="flex items-center justify-between mb-4">
                        <p className="text-sm text-gray-500">{visibleTasks.length} tasks total</p>
                        {(user?.role === 'admin' || user?.role === 'manager') && (
                            <button 
                                onClick={() => setShowAddTask(true)}
                                className="btn-primary"
                            >
                                <Plus className="w-4 h-4" />Add Task
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                        {Object.entries(TASK_STATUS_CONFIG).map(([status, cfg]) => {
                            const Icon = cfg.icon;
                            return (
                                <div 
                                    key={status} 
                                    className="card overflow-hidden"
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDrop(e, status)}
                                >
                                    <div className={clsx('px-4 py-3 border-b flex items-center gap-2', cfg.cls)}>
                                        <Icon className="w-4 h-4 opacity-70" />
                                        <span className="text-sm font-semibold text-gray-700">{cfg.label}</span>
                                        <span className="ml-auto text-xs text-gray-400 bg-white/60 px-1.5 py-0.5 rounded-full">{tasksByStatus[status]?.length || 0}</span>
                                    </div>
                                    <div className="p-2 space-y-1.5 min-h-[120px]">
                                        {tasksByStatus[status]?.map((task) => (
                                            <div 
                                                key={task._id} 
                                                draggable
                                                onDragStart={(e) => handleDragStart(e, task._id)}
                                                onClick={() => setSelectedTaskId(task._id)}
                                                className={clsx(
                                                    "bg-gray-50 hover:bg-indigo-50 rounded-lg px-3 py-2.5 cursor-pointer transition-all group border border-transparent hover:border-indigo-200 shadow-sm hover:shadow",
                                                    draggingTaskId === task._id && "opacity-40 scale-95"
                                                )}
                                            >
                                                <p className="text-sm text-gray-800 font-medium group-hover:text-indigo-700 transition-colors">{task.title}</p>
                                                <div className="flex items-center justify-between mt-1.5">
                                                    <span className={clsx('badge text-[10px]', PRIORITY_COLORS[task.priority] || 'badge-gray')}>{task.priority}</span>
                                                    {task.assigneeId && (
                                                        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center">
                                                            <span className="text-white text-[9px] font-bold">{task.assigneeId?.name?.[0]?.toUpperCase()}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {(user?.role === 'admin' || user?.role === 'manager') && (
                                            <button 
                                                onClick={() => setShowAddTask(true)}
                                                className="w-full text-xs text-gray-400 hover:text-indigo-500 py-3 flex items-center justify-center gap-1 transition-colors border-2 border-dashed border-transparent hover:border-indigo-200 rounded-lg"
                                            >
                                                <Plus className="w-3 h-3" /> Add Task
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tab: Files */}
            {activeTab === 'files' && (
                <div>
                    <div className="flex items-center justify-between mb-4">
                        <p className="text-sm text-gray-500">{files.length} file{files.length !== 1 ? 's' : ''} attached</p>
                        {(user?.role === 'admin' || user?.role === 'manager') && (
                            <button className="btn-primary" onClick={() => setShowUpload(true)}>
                                <Plus className="w-4 h-4" />Upload File
                            </button>
                        )}
                    </div>
                    {files.length === 0 ? (
                        <div
                            className="text-center py-16 border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/30 transition-all"
                            onClick={() => setShowUpload(true)}
                        >
                            <Paperclip className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                            <p className="text-gray-400 font-medium">No files yet</p>
                            <p className="text-gray-300 text-sm mt-1">Click to upload project documents</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {files.map((file) => (
                                <FileCard key={file._id} file={file} />
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Tab: Notes */}
            {activeTab === 'notes' && (
                <div className="max-w-3xl">
                    <form onSubmit={handleAddNote} className="mb-8">
                        <label htmlFor="note" className="block text-sm font-medium text-gray-700 mb-2">
                            Add a Project Note or Update
                        </label>
                        <div className="mt-1 relative rounded-md shadow-sm">
                            <textarea
                                id="note"
                                rows={3}
                                className="input block w-full resize-none"
                                placeholder="Write something..."
                                value={newNote}
                                onChange={(e) => setNewNote(e.target.value)}
                                disabled={submittingNote}
                            />
                        </div>
                        <div className="mt-3 flex justify-end">
                            <button
                                type="submit"
                                className="btn-primary"
                                disabled={!newNote.trim() || submittingNote}
                            >
                                {submittingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Post Note'}
                            </button>
                        </div>
                    </form>

                    <div className="space-y-4">
                        <h3 className="text-lg font-medium tracking-tight text-gray-900 border-b pb-2">Recent Notes</h3>
                        {notes.length === 0 ? (
                            <p className="text-gray-500 italic py-4">No notes have been added to this project yet.</p>
                        ) : (
                            notes.map((note) => (
                                <div key={note._id} className="bg-white p-4 rounded-xl border shadow-sm group">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                                                {note.createdBy?.name?.[0]?.toUpperCase() || 'U'}
                                            </div>
                                            <span className="font-medium text-sm text-gray-900">{note.createdBy?.name}</span>
                                            <span className="text-xs text-gray-500 capitalize px-2 py-0.5 bg-gray-100 rounded-full">{note.createdBy?.role}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-gray-400">{format(new Date(note.createdAt), 'MMM d, yyyy h:mm a')}</span>
                                            {(user?.role === 'admin' || user?._id === note.createdBy?._id || user?.id === note.createdBy?._id) && (
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => { setEditingNoteId(note._id); setEditNoteContent(note.content); }}
                                                        className="text-gray-400 hover:text-indigo-600 transition-colors p-1"
                                                        title="Edit Note"
                                                        aria-label="Edit Note"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteNoteClick(note._id)}
                                                        className="text-gray-400 hover:text-red-600 transition-colors p-1"
                                                        title="Delete Note"
                                                        aria-label="Delete Note"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {editingNoteId === note._id ? (
                                        <div className="mt-3">
                                            <textarea
                                                className="input block w-full resize-y text-sm mb-2"
                                                rows={3}
                                                value={editNoteContent}
                                                onChange={(e) => setEditNoteContent(e.target.value)}
                                                title="Edit note content"
                                            />
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => setEditingNoteId(null)} className="btn-secondary text-xs px-3 py-1.5" disabled={savingNoteId === note._id}>Cancel</button>
                                                <button onClick={() => handleUpdateNote(note._id)} className="btn-primary text-xs px-3 py-1.5" disabled={savingNoteId === note._id}>
                                                    {savingNoteId === note._id ? <Loader2 className="w-3.5 h-3.5 animate-spin"/> : 'Save'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-gray-700 text-sm whitespace-pre-wrap">{note.content}</p>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Tab: Milestones */}
            {activeTab === 'milestones' && (
                <div>
                    <div className="flex items-center justify-between mb-6">
                        <p className="text-sm text-gray-500">{milestones.length} milestones</p>
                        {(user?.role === 'admin' || user?.role === 'manager') && (
                            <button className="btn-primary" onClick={() => setShowMilestoneForm(true)}>
                                <Plus className="w-4 h-4" /> Add Milestone
                            </button>
                        )}
                    </div>
                    {milestones.length === 0 ? (
                        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-2xl">
                            <CheckCircle2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                            <p className="text-gray-400 font-medium">No milestones defined</p>
                            <p className="text-gray-300 text-sm mt-1">Break this project down into major phases</p>
                        </div>
                    ) : (
                        <div className="space-y-4 max-w-4xl relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 before:to-transparent">
                            {milestones.map((m, idx) => (
                                <div key={m._id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                    {/* Timeline dot */}
                                    <div className={clsx(
                                        "flex items-center justify-center w-10 h-10 rounded-full border-4 border-white shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 transition-colors",
                                        m.completed ? "bg-green-500 text-white" : "bg-gray-100 text-gray-400"
                                    )}>
                                        {m.completed ? <CheckCircle2 className="w-5 h-5" /> : <span className="text-sm font-bold">{idx + 1}</span>}
                                    </div>

                                    {/* Card */}
                                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] card p-5 hover:shadow-md hover:border-indigo-100 transition-all group-odd:ml-auto relative group/card">
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className={clsx("font-bold text-lg", m.completed ? "text-gray-400 line-through" : "text-gray-900")}>{m.title}</h4>
                                                <div className="flex items-center gap-2">
                                                    {(user?.role === 'admin' || user?.role === 'manager') && (
                                                        <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); setSelectedMilestone(m); }}
                                                                className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                                                title="Edit Milestone"
                                                            >
                                                                <Edit2 className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleDeleteMilestone(m._id); }}
                                                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                                title="Delete Milestone"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                            <div className="w-px h-4 bg-gray-100 mx-1" />
                                                        </div>
                                                    )}
                                                    <button
                                                        onClick={async () => {
                                                            try {
                                                                const { data } = await api.patch(`/api/milestones/${m._id}/toggle`);
                                                                setMilestones(prev => prev.map(old => old._id === m._id ? data.milestone : old));
                                                                if (data.milestone.invoiceId) {
                                                                    const { data: iData } = await api.get('/api/invoices', { params: { projectId: id } });
                                                                    setInvoices(iData.invoices);
                                                                    toast.success('Milestone completed and invoice generated!');
                                                                } else {
                                                                    toast.success(m.completed ? 'Milestone marked as pending' : 'Milestone completed!');
                                                                }
                                                            } catch (e) {
                                                                toast.error('Failed to update milestone');
                                                            }
                                                        }}
                                                        className={clsx(
                                                            "px-3 py-1 text-xs rounded-full font-semibold border transition-colors",
                                                            m.completed ? "border-green-200 text-green-600 bg-green-50 hover:bg-green-100" : "border-gray-200 text-gray-600 hover:bg-gray-50 bg-white"
                                                        )}
                                                    >
                                                        {m.completed ? 'Completed' : 'Mark Done'}
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-gray-500 text-sm mb-4">{m.description}</p>
                                            <div className="flex items-center gap-4 text-xs font-semibold">
                                                <span className={clsx("flex items-center gap-1", m.completed ? "text-gray-400" :
                                                    (m.dueDate && new Date(m.dueDate) < new Date() ? "text-red-500" : "text-indigo-600"))}>
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {m.dueDate ? format(new Date(m.dueDate), 'MMM d, yyyy') : 'No due date'}
                                                </span>
                                                {isPrivileged && m.autoInvoice && (
                                                    <span className="flex items-center gap-1 text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                                                        <Sparkles className="w-3 h-3" />
                                                        Auto-Invoice: ₹{m.invoiceAmount?.toLocaleString()}
                                                    </span>
                                                )}
                                                {isPrivileged && m.invoiceId && (
                                                    <Link href="/dashboard/invoices" className="flex items-center gap-1 text-green-600 hover:underline">
                                                        <CheckCircle2 className="w-3 h-3" />
                                                        Invoiced
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Modals */}
            {showUpload && (
                <FileUploadModal
                    relatedId={id}
                    relatedModel="Project"
                    onClose={() => setShowUpload(false)}
                    onSuccess={onFileUploaded}
                />
            )}

            {showAI && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-indigo-500 to-purple-600 text-white">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-indigo-200" />
                                Project Risk Analysis
                            </h2>
                            <button onClick={() => setShowAI(false)} className="text-white/80 hover:text-white transition-colors text-xl leading-none">
                                ✕
                            </button>
                        </div>
                        <div className="p-6 bg-gray-50 min-h-[200px]">
                            {loadingAI ? (
                                <div className="flex flex-col items-center justify-center py-10">
                                    <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mb-4" />
                                    <p className="text-indigo-900 font-medium">Analyzing project data with Gemini AI...</p>
                                    <p className="text-sm text-gray-500 mt-1">This may take a few seconds.</p>
                                </div>
                            ) : (
                                <div className="text-gray-700 leading-relaxed whitespace-pre-wrap text-sm border-l-4 border-indigo-400 pl-4 bg-white p-4 rounded-r-xl shadow-sm">
                                    {aiInsight}
                                </div>
                            )}
                        </div>
                        <div className="p-4 border-t border-gray-100 bg-white flex justify-end">
                            <button onClick={() => setShowAI(false)} className="btn-secondary">
                                Close Analysis
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {(showMilestoneForm || selectedMilestone) && (
                <MilestoneModal
                    projectId={id}
                    milestone={selectedMilestone}
                    onClose={() => {
                        setShowMilestoneForm(false);
                        setSelectedMilestone(null);
                    }}
                    onSuccess={(m: any) => {
                        if (selectedMilestone) {
                            setMilestones(prev => 
                                prev.map(old => old._id === m._id ? m : old)
                                    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                            );
                            toast.success('Milestone updated');
                        } else {
                            setMilestones(prev => 
                                [...prev, m].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                            );
                            toast.success('Milestone added');
                        }
                    }}
                />
            )}

            <UserSelectionModal
                isOpen={showMembersModal}
                onClose={() => setShowMembersModal(false)}
                title="Manage Project Members"
                type="employee"
                currentIds={project.memberIds?.map((m: any) => m._id) || []}
                onSelect={handleUpdateMembers}
            />

            <UserSelectionModal
                isOpen={showClientsModal}
                onClose={() => setShowClientsModal(false)}
                title="Manage Project Clients"
                type="client"
                currentIds={project.clientIds?.map((c: any) => c._id) || []}
                onSelect={handleUpdateClients}
            />

            {activeTab === 'timelogs' && (
                <div className="card p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Clock className="w-5 h-5 text-indigo-500" /> Project Time Logs
                            </h3>
                            <p className="text-sm text-gray-500">All time recorded for this project across all tasks</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Total Time Logged</p>
                            <p className="text-2xl font-black text-indigo-600">
                                {projectLogs.reduce((acc, l) => acc + (l.durationMinutes / 60), 0).toFixed(1)}h
                            </p>
                        </div>
                    </div>

                    {projectLogs.length === 0 ? (
                        <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-100">
                            <Clock className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                            <p className="text-gray-400 font-medium">No time logs recorded yet</p>
                            <p className="text-xs text-gray-400 mt-1">Time logs will appear here once tasks are worked on</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-gray-100">
                                        <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">User</th>
                                        <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Task</th>
                                        <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Description</th>
                                        <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Hours</th>
                                        <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {projectLogs.map((log: any) => (
                                        <tr key={log._id} className="group hover:bg-gray-50/50 transition-colors">
                                            <td className="py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden">
                                                        {log.userId?.photoUrl ? (
                                                            <img src={log.userId.photoUrl} alt="" className="w-full h-full object-cover" />
                                                        ) : (
                                                            <span className="text-xs font-bold text-indigo-600">{log.userId?.name?.[0]?.toUpperCase()}</span>
                                                        )}
                                                    </div>
                                                    <span className="text-sm font-medium text-gray-900">{log.userId?.name}</span>
                                                </div>
                                            </td>
                                            <td className="py-4">
                                                <div className="flex items-center gap-2">
                                                    <CheckSquare className="w-3.5 h-3.5 text-gray-400" />
                                                    <span className="text-sm text-gray-600 truncate max-w-[200px]">{log.taskId?.title}</span>
                                                </div>
                                            </td>
                                            <td className="py-4">
                                                <p className="text-sm text-gray-500 line-clamp-1">{log.description}</p>
                                            </td>
                                            <td className="py-4 text-right">
                                                <span className="text-sm font-bold text-gray-900">{(log.durationMinutes / 60).toFixed(1)}h</span>
                                            </td>
                                            <td className="py-4 text-right">
                                                <span className="text-xs text-gray-400">{format(new Date(log.startTime), 'MMM d, yyyy')}</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {showAddTask && (
                <CreateTaskModal
                    projectId={id}
                    onClose={() => setShowAddTask(false)}
                    onSuccess={(newTask) => {
                        setTasks(prev => [newTask, ...prev]);
                        toast.success('Task added successfully');
                    }}
                />
            )}

            {showEditProject && (
                <EditProjectModal
                    project={project}
                    onClose={() => setShowEditProject(false)}
                    onSuccess={(updatedProject) => {
                        setProject(updatedProject);
                        toast.success('Project updated successfully');
                    }}
                />
            )}

            {selectedTaskId && (
                <TaskDetailModal
                    taskId={selectedTaskId}
                    onClose={() => setSelectedTaskId(null)}
                    onUpdated={(updatedTask) => {
                        setTasks(prev => prev.map(t => t._id === updatedTask._id ? updatedTask : t));
                    }}
                    onDeleted={(deletedId) => {
                        setTasks(prev => prev.filter(t => t._id !== deletedId));
                    }}
                />
            )}

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title={confirmModal.title}
                message={confirmModal.message}
                onConfirm={() => {
                    if (confirmModal.type === 'milestone' && confirmModal.id) confirmDeleteMilestone(confirmModal.id);
                    if (confirmModal.type === 'note' && confirmModal.id) confirmDeleteNote(confirmModal.id);
                }}
                onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
            />
        </div>
    );
}

function FileCard({ file }: { file: any }) {
    const ext = file.name?.split('.').pop()?.toUpperCase() || 'FILE';
    const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext.toLowerCase());
    const isLink = file.isLinkOnly || file.storageType === 'external';

    return (
        <a href={file.fileUrl} target="_blank" rel="noopener noreferrer"
            className="card p-4 hover:shadow-md transition-all flex items-center gap-3 cursor-pointer group"
        >
            <div className={clsx(
                'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 text-[10px] font-bold',
                isImage ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-500',
                isLink && 'bg-amber-50 text-amber-600'
            )}>
                {isImage && file.fileUrl
                    ? <img src={file.fileUrl} alt="" className="w-full h-full rounded-lg object-cover" />
                    : isLink ? <Globe className="w-5 h-5" /> : ext.slice(0, 4)
                }
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate group-hover:text-indigo-600 transition-colors">{file.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                    {file.fileSize > 0 ? `${(file.fileSize / 1024).toFixed(1)} KB` : isLink ? 'External Link' : ''}
                    {file.uploadedBy?.name && ` · ${file.uploadedBy.name}`}
                </p>
            </div>
            {isLink && <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-amber-500 transition-colors" />}
        </a>
    );
}

function MilestoneModal({ projectId, milestone, onClose, onSuccess }: any) {
    const isEdit = !!milestone;
    const [form, setForm] = useState({
        title: milestone?.title || '',
        description: milestone?.description || '',
        dueDate: milestone?.dueDate ? new Date(milestone.dueDate).toISOString().split('T')[0] : '',
        order: milestone?.order || 1,
        autoInvoice: milestone?.autoInvoice || false,
        invoiceAmount: milestone?.invoiceAmount || 0,
        invoiceDescription: milestone?.invoiceDescription || ''
    });
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                const { data } = await api.put(`/api/milestones/${milestone._id}`, form);
                onSuccess(data.milestone);
            } else {
                const { data } = await api.post(`/api/milestones/project/${projectId}`, form);
                onSuccess(data.milestone);
            }
            onClose();
        } catch (error) {
            console.error(error);
            toast.error(isEdit ? 'Failed to update milestone' : 'Failed to create milestone');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">{isEdit ? 'Edit Milestone' : 'New Project Milestone'}</h2>
                    <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center transition-colors">
                        ✕
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                    <div>
                        <label className="label">Milestone Title *</label>
                        <input required autoFocus value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="input" placeholder="e.g., Phase 1 Completion" />
                    </div>
                    <div>
                        <label className="label">Description</label>
                        <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className="input resize-none" rows={3} placeholder="What needs to be achieved?" />
                    </div>
                    <div>
                        <label htmlFor="milestone-due-date" className="label">Target Date *</label>
                        <input id="milestone-due-date" type="date" required value={form.dueDate} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} className="input" />
                    </div>

                    <div className="pt-2 border-t border-gray-50 mt-4">
                        <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                                type="checkbox"
                                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                checked={form.autoInvoice}
                                onChange={e => setForm(p => ({ ...p, autoInvoice: e.target.checked }))}
                            />
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                                    Enable Auto-Invoicing <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                                </p>
                                <p className="text-xs text-gray-500">Generate a draft invoice when completed</p>
                            </div>
                        </label>
                    </div>

                    {form.autoInvoice && (
                        <div className="space-y-4 animate-in slide-in-from-top-2 duration-200">
                            <div>
                                <label className="label">Invoice Amount (₹)</label>
                                <input
                                    type="number"
                                    required={form.autoInvoice}
                                    value={form.invoiceAmount}
                                    onChange={e => setForm(p => ({ ...p, invoiceAmount: Number(e.target.value) }))}
                                    className="input font-mono font-bold text-indigo-600"
                                    placeholder="0.00"
                                />
                            </div>
                            <div>
                                <label className="label">Invoice Description (Optional)</label>
                                <input
                                    value={form.invoiceDescription}
                                    onChange={e => setForm(p => ({ ...p, invoiceDescription: e.target.value }))}
                                    className="input"
                                    placeholder="e.g., First milestone payment"
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
                        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
                        <button type="submit" disabled={loading} className="btn-primary">
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (isEdit ? 'Save Changes' : 'Create Milestone')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
