import { useState, useEffect } from 'react';
import api from '../lib/api';
import { X, Target, AlignLeft, Users, Calendar, TrendingUp, Loader2, Sparkles, Gift, Zap, Palette } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

interface Props {
    onClose: () => void;
    onSuccess: (goal: any) => void;
    editGoal?: any;
}

const GOAL_TYPES = ['personal', 'team', 'company'];
const STATUSES = ['active', 'paused', 'completed', 'cancelled'];
const DIFFICULTIES = [
    { value: 'easy', label: 'Easy', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100', icon: '🌱' },
    { value: 'medium', label: 'Medium', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100', icon: '🚀' },
    { value: 'hard', label: 'Hard', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100', icon: '⛰️' },
    { value: 'heroic', label: 'Heroic', color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-100', icon: '⚡' },
];

const PRESET_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];

export default function CreateGoalModal({ onClose, onSuccess, editGoal }: Props) {
    const isEdit = !!editGoal;
    const [loading, setLoading] = useState(false);
    const [employees, setEmployees] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'basics' | 'vision'>('basics');
    
    const [form, setForm] = useState({
        title: editGoal?.title || '',
        description: editGoal?.description || '',
        type: editGoal?.type || 'personal',
        status: editGoal?.status || 'active',
        progress: editGoal?.progress || 0,
        ownerId: editGoal?.ownerId?._id || editGoal?.ownerId || '',
        dueDate: editGoal?.dueDate ? editGoal.dueDate.slice(0, 10) : '',
        motivation: editGoal?.motivation || '',
        celebration: editGoal?.celebration || '',
        difficulty: editGoal?.difficulty || 'medium',
        color: editGoal?.color || '#6366f1',
    });

    useEffect(() => {
        api.get('/api/users', { params: { limit: 100 } }).then(({ data }) => setEmployees(data.users || []));
    }, []);

    const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setForm(prev => ({ ...prev, [k]: e.target.value }));

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!form.title.trim()) return toast.error('Title is required');
        setLoading(true);
        try {
            if (isEdit) {
                const { data } = await api.put(`/api/goals/${editGoal._id}`, form);
                toast.success('Goal updated! Keep pushing! 🚀');
                onSuccess(data.goal);
            } else {
                const { data } = await api.post('/api/goals', form);
                toast.success('Goal set! Let\'s make it happen! 🎯');
                onSuccess(data.goal);
            }
            onClose();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to save goal');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header with Background Gradient */}
                <div className={clsx("goal-header px-6 py-8 text-white transition-colors duration-500")}>
                    <style jsx>{`
                        .goal-header {
                            background-color: ${form.color};
                            background-image: linear-gradient(135deg, ${form.color} 0%, #1e1b4b 160%);
                        }
                    `}</style>
                    <div className="absolute top-0 right-0 p-6 opacity-10">
                        <Target className="w-32 h-32 rotate-12" />
                    </div>
                    
                    <div className="relative flex items-start justify-between">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-white/80 font-medium text-sm">
                                <Sparkles className="w-4 h-4" />
                                <span>{isEdit ? 'UPDATING VISION' : 'SETTING A NEW VISION'}</span>
                            </div>
                            <h2 className="text-2xl font-bold tracking-tight">
                                {form.title || (isEdit ? 'Edit Goal' : 'Your Future Achievement')}
                            </h2>
                        </div>
                        <button 
                            onClick={onClose} 
                            type="button"
                            aria-label="Close modal"
                            title="Close modal"
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                        >
                            <X className="w-4 h-4 text-white" />
                        </button>
                    </div>

                    {/* Tabs */}
                    <div className="flex gap-4 mt-6">
                        <button 
                            onClick={() => setActiveTab('basics')}
                            type="button"
                            title="View Basic Details"
                            className={clsx("text-sm font-semibold px-1 pb-2 border-b-2 transition-all", activeTab === 'basics' ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white/80')}
                        >Details</button>
                        <button 
                            onClick={() => setActiveTab('vision')}
                            type="button"
                            title="View Vision and Motivation"
                            className={clsx("text-sm font-semibold px-1 pb-2 border-b-2 transition-all", activeTab === 'vision' ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white/80')}
                        >The Motivation</button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                    {activeTab === 'basics' ? (
                        <div className="space-y-5">
                            <div>
                                <label htmlFor="goalTitle" className="label text-xs uppercase tracking-wider font-bold text-gray-400">Goal Title *</label>
                                <div className="relative mt-1.5">
                                    <Target className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input id="goalTitle" value={form.title} onChange={set('title')} placeholder="What is the ultimate objective?" title="Goal Title" className="input pl-10 h-11 text-base font-medium border-gray-100 bg-gray-50/50 focus:bg-white" required />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="goalDueDate" className="label text-xs uppercase tracking-wider font-bold text-gray-400">Target Date</label>
                                    <div className="relative mt-1.5">
                                        <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <input id="goalDueDate" value={form.dueDate} onChange={set('dueDate')} type="date" title="Target Date" className="input pl-10 h-11 border-gray-100 bg-gray-50/50 focus:bg-white" />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="goalOwner" className="label text-xs uppercase tracking-wider font-bold text-gray-400">Owner</label>
                                    <div className="relative mt-1.5">
                                        <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <select id="goalOwner" value={form.ownerId} onChange={set('ownerId')} title="Select Goal Owner" className="select pl-10 h-11 border-gray-100 bg-gray-50/50 focus:bg-white">
                                            <option value="">Choose Leader</option>
                                            {employees.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="label text-xs uppercase tracking-wider font-bold text-gray-400">Theme Color</label>
                                <div className="flex gap-3 mt-2">
                                    {PRESET_COLORS.map(c => (
                                        <button 
                                            key={c}
                                            type="button"
                                            title={`Set theme color to ${c}`}
                                            aria-label={`Set theme color to ${c}`}
                                            onClick={() => setForm(f => ({ ...f, color: c }))}
                                            className={clsx("w-8 h-8 rounded-full border-2 transition-transform hover:scale-110", `color-swatch-${c.replace('#', '')}`, form.color === c ? "border-indigo-600 ring-2 ring-indigo-100" : "border-transparent")}
                                        >
                                            <style jsx>{` .color-swatch-${c.replace('#', '')} { background-color: ${c}; } `}</style>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="goalType" className="label text-xs uppercase tracking-wider font-bold text-gray-400">Scope Type</label>
                                    <select id="goalType" value={form.type} onChange={set('type')} title="Goal Type" className="select mt-1.5 border-gray-100 bg-gray-50/50">
                                        {GOAL_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)} Scope</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="goalStatus" className="label text-xs uppercase tracking-wider font-bold text-gray-400">Current Status</label>
                                    <select id="goalStatus" value={form.status} onChange={set('status')} title="Goal Status" className="select mt-1.5 border-gray-100 bg-gray-50/50">
                                        {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="bg-indigo-50/50 rounded-2xl p-5 border border-indigo-100">
                                <label htmlFor="goalMotivation" className="flex items-center gap-2 text-sm font-bold text-indigo-900 mb-2">
                                    <Zap className="w-4 h-4 text-indigo-600" />
                                    The "Why" (Vision)
                                </label>
                                <textarea 
                                    id="goalMotivation"
                                    value={form.motivation} 
                                    onChange={set('motivation')} 
                                    title="Motivation"
                                    placeholder="Explain why this goal matters. What impact will it have? What's the fire behind it?" 
                                    rows={3} 
                                    className="w-full bg-transparent border-0 p-0 text-sm italic text-gray-600 placeholder-indigo-300 focus:ring-0 resize-none" 
                                />
                            </div>

                            <div className="bg-emerald-50/50 rounded-2xl p-5 border border-emerald-100">
                                <label htmlFor="goalCelebration" className="flex items-center gap-2 text-sm font-bold text-emerald-900 mb-2">
                                    <Gift className="w-4 h-4 text-emerald-600" />
                                    The "Reward" (Celebration)
                                </label>
                                <textarea 
                                    id="goalCelebration"
                                    value={form.celebration} 
                                    onChange={set('celebration')} 
                                    title="Celebration Plan"
                                    placeholder="How will we celebrate when this is achieved? Coffee? Team dinner? Or just unbridled joy?" 
                                    rows={2} 
                                    className="w-full bg-transparent border-0 p-0 text-sm italic text-gray-600 placeholder-emerald-300 focus:ring-0 resize-none" 
                                />
                            </div>

                            <div>
                                <label className="label text-xs uppercase tracking-wider font-bold text-gray-400 mb-3">Intensity / Difficulty</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {DIFFICULTIES.map(d => (
                                        <button
                                            key={d.value}
                                            type="button"
                                            title={`Set difficulty to ${d.label}`}
                                            aria-label={`Set difficulty to ${d.label}`}
                                            onClick={() => setForm(f => ({ ...f, difficulty: d.value }))}
                                            className={clsx(
                                                "flex flex-col items-center justify-center p-3 rounded-2xl border transition-all hover:shadow-md",
                                                form.difficulty === d.value 
                                                    ? `${d.bg} ${d.border} ${d.color} ring-2 ring-offset-2 ring-indigo-50 scale-105` 
                                                    : "bg-white border-gray-100 text-gray-400 opacity-60"
                                            )}
                                        >
                                            <span className="text-xl mb-1">{d.icon}</span>
                                            <span className="text-[10px] font-bold uppercase tracking-tight">{d.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </form>

                <div className="px-6 py-6 border-t border-gray-50 flex items-center justify-between bg-gray-50/30">
                    <div className="text-xs text-gray-400 italic flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        A journey of a thousand miles...
                    </div>
                    <div className="flex gap-3">
                        <button 
                            onClick={onClose} 
                            type="button" 
                            title="Cancel"
                            className="text-sm font-bold text-gray-400 hover:text-gray-600 px-4 transition-colors"
                        >Cancel</button>
                        <button 
                            onClick={handleSubmit} 
                            disabled={loading} 
                            title={isEdit ? 'Update Vision' : 'Commit to Goal'}
                            className="commit-btn h-11 px-6 rounded-xl text-white font-bold text-sm shadow-xl shadow-indigo-200 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                        >
                            <style jsx>{`
                                .commit-btn { background-color: ${form.color}; }
                            `}</style>
                            {loading ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : (
                                <>
                                    <Zap className="w-4 h-4 fill-current" />
                                    <span>{isEdit ? 'Update Vision' : 'Commit to Goal'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
