'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Target, Plus, Loader2, TrendingUp, CheckCircle2, Clock, Pencil, ChevronDown, ChevronUp, Check, Zap, Gift, Flame, Sparkles, Filter, Trophy } from 'lucide-react';
import clsx from 'clsx';
import CreateGoalModal from '../../../components/CreateGoalModal';
import toast from 'react-hot-toast';
import { useAuth } from '../../../lib/auth-context';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_COLORS: Record<string, string> = {
    active: 'badge-blue',
    completed: 'badge-green',
    cancelled: 'badge-red',
    paused: 'badge-orange',
};

interface KeyResult { _id: string; text: string; done: boolean; }

function GoalCard({ goal, onEdit, onProgressUpdate, canEdit }: { goal: any; onEdit: () => void; onProgressUpdate: (id: string, progress: number) => void; canEdit: boolean }) {
    const [expanded, setExpanded] = useState(false);
    const [keyResults, setKeyResults] = useState<KeyResult[]>(
        goal.keyResults?.map((kr: any, i: number) => ({ _id: kr._id || i.toString(), text: kr.text || kr, done: kr.done || false })) || []
    );
    const [newKR, setNewKR] = useState('');

    async function addKeyResult() {
        if (!newKR.trim()) return;
        const updated = [...keyResults, { _id: Date.now().toString(), text: newKR.trim(), done: false }];
        setKeyResults(updated);
        setNewKR('');
        try {
            const payload = updated.map(kr => ({ text: kr.text, done: kr.done }));
            await api.put(`/api/goals/${goal._id}`, { keyResults: payload });
        } catch { toast.error('Failed to save key result'); }
    }

    async function toggleKR(_id: string) {
        const updated = keyResults.map(kr => kr._id === _id ? { ...kr, done: !kr.done } : kr);
        setKeyResults(updated);
        const pct = updated.length > 0 ? Math.round((updated.filter(k => k.done).length / updated.length) * 100) : goal.progress;
        try {
            const payload = updated.map(kr => ({ text: kr.text, done: kr.done }));
            await api.put(`/api/goals/${goal._id}`, { keyResults: payload, progress: pct });
            onProgressUpdate(goal._id, pct);
        } catch { toast.error('Failed to update'); }
    }

    const difficultyMap: Record<string, { label: string; icon: string; class: string; glow: string }> = {
        easy: { label: 'Easy', icon: '🌱', class: 'text-emerald-600 bg-emerald-50 border-emerald-100', glow: 'shadow-emerald-200/50' },
        medium: { label: 'Medium', icon: '🚀', class: 'text-blue-600 bg-blue-50 border-blue-100', glow: 'shadow-blue-200/50' },
        hard: { label: 'Hard', icon: '⛰️', class: 'text-orange-600 bg-orange-50 border-orange-100', glow: 'shadow-orange-200/50' },
        heroic: { label: 'Heroic', icon: '⚡', class: 'text-purple-600 bg-purple-50 border-purple-100', glow: 'shadow-purple-200/50' },
    };

    const diff = difficultyMap[goal.difficulty || 'medium'];
    const doneCount = keyResults.filter(k => k.done).length;
    const progress = keyResults.length > 0 ? Math.round((doneCount / keyResults.length) * 100) : (goal.progress || 0);

    return (
        <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative bg-white rounded-[2.5rem] p-1 border border-gray-100 shadow-xl shadow-gray-200/40 hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 overflow-hidden"
        >
            <div className="goal-indicator absolute top-0 left-0 w-2.5 h-full transition-all duration-500 group-hover:w-3.5" />
            <style jsx>{` 
                .goal-indicator { background-color: ${goal.color || '#6366f1'}; } 
                .goal-icon-bg { 
                    background-color: ${goal.color || '#6366f1'}10; 
                    color: ${goal.color || '#6366f1'}; 
                } 
            `}</style>

            <div className="p-8 pl-10">
                <div className="flex items-start justify-between mb-6">
                    <div className="flex items-start gap-6">
                        <div className="goal-icon-bg w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg relative overflow-hidden">
                            <div className="absolute inset-0 bg-white/40 backdrop-blur-sm" />
                            <Target className="w-8 h-8 relative z-10" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-3 mb-2">
                                <h3 className="font-black text-gray-900 text-2xl tracking-tight leading-tight group-hover:text-indigo-600 transition-colors">
                                    {goal.title}
                                </h3>
                                {goal.difficulty && (
                                    <span className={clsx(
                                        "text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-full border-2 flex items-center gap-2 shadow-sm", 
                                        diff.class, diff.glow
                                    )}>
                                        {diff.icon} {diff.label}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={clsx('text-[10px] uppercase font-black tracking-[0.25em] px-2.5 py-1 rounded-lg', 
                                    goal.status === 'active' ? 'bg-blue-50 text-blue-600' : 
                                    goal.status === 'completed' ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-50 text-gray-400'
                                )}>{goal.status}</span>
                                <div className="flex items-center gap-2 bg-gray-50 px-3 py-1 rounded-lg border border-gray-100">
                                    <div className="w-6 h-6 rounded-full overflow-hidden shadow-sm border border-white">
                                        <img src={goal.ownerId?.photoUrl || `https://ui-avatars.com/api/?name=${goal.ownerId?.name}`} alt="" className="w-full h-full object-cover" />
                                    </div>
                                    <span className="text-[10px] uppercase font-black text-gray-400 tracking-widest">{goal.ownerId?.name || 'Assigned'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    {canEdit && (
                        <button onClick={onEdit} className="w-11 h-11 rounded-2xl bg-gray-50 hover:bg-white border border-gray-100 flex items-center justify-center transition-all hover:shadow-md hover:border-gray-200 text-gray-400 hover:text-indigo-600" title="Edit goal">
                            <Pencil className="w-4.5 h-4.5" />
                        </button>
                    )}
                </div>

                {/* Progress Visualizer */}
                <div className="mb-8 bg-gray-50/50 p-5 rounded-[2rem] border border-gray-100/50">
                    <div className="flex justify-between items-end mb-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Current Momentum</p>
                                {progress > 0 && <Flame className="w-3 h-3 text-orange-500 animate-pulse" />}
                            </div>
                            <p className="text-2xl font-black text-gray-900 leading-none tracking-tight">{progress}% <span className="text-sm text-gray-400 font-bold uppercase tracking-widest ml-1">Reached</span></p>
                        </div>
                        <div className="flex -space-x-2.5">
                            <AnimatePresence>
                                {keyResults.slice(0, 3).map((kr, i) => (
                                    <motion.div 
                                        key={kr._id}
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className={clsx(
                                            "w-7 h-7 rounded-full border-2 border-white flex items-center justify-center overflow-hidden z-10 shadow-sm",
                                            kr.done ? "bg-emerald-500" : "bg-gray-200"
                                        )}
                                    >
                                        {kr.done ? <Check className="w-3 h-3 text-white" /> : <span className="text-[9px] font-black text-gray-400">{i+1}</span>}
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            {keyResults.length > 3 && (
                                <div className="w-7 h-7 rounded-full border-2 border-white bg-gray-900 flex items-center justify-center z-0 text-[10px] font-black text-white shadow-sm">
                                    +{keyResults.length - 3}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="h-4 bg-white rounded-full overflow-hidden p-1 border border-gray-100">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            className="h-full rounded-full shadow-[0_0_15px_rgba(99,102,241,0.4)] relative overflow-hidden"
                            style={{ backgroundColor: goal.color || '#6366f1' }}
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
                        </motion.div>
                    </div>
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-4">
                        {goal.dueDate && (
                            <div className={clsx(
                                "flex items-center gap-2.5 px-4 py-2 rounded-xl border-2 font-black text-[11px] tracking-tight",
                                new Date(goal.dueDate) < new Date() ? "bg-red-50 border-red-100 text-red-600 shadow-sm shadow-red-100" : "bg-gray-50 border-gray-100 text-gray-500"
                            )}>
                                <Clock className="w-4 h-4" />
                                {new Date(goal.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </div>
                        )}
                        {keyResults.length > 0 && (
                            <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-indigo-50 border-2 border-indigo-100 text-[11px] font-black text-indigo-600 shadow-sm shadow-indigo-100 tracking-tight uppercase">
                                <Zap className="w-4 h-4" />
                                {doneCount}/{keyResults.length} Locked
                            </div>
                        )}
                    </div>
                    
                    <button
                        onClick={() => setExpanded(e => !e)}
                        className="group/btn px-5 py-2.5 rounded-2xl hover:bg-gray-900 hover:text-white transition-all duration-300 text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 flex items-center gap-2.5 active:scale-95"
                    >
                        {expanded ? 'Retract' : 'Strategic Path'}
                        <motion.div animate={{ rotate: expanded ? 180 : 0 }}>
                            <ChevronDown className="w-4.5 h-4.5" />
                        </motion.div>
                    </button>
                </div>

                <AnimatePresence>
                    {expanded && (
                        <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="mt-8 pt-8 border-t-2 border-dashed border-gray-100 space-y-8">
                                {goal.motivation && (
                                    <div className="bg-indigo-900 p-6 rounded-[2rem] border border-white/10 relative overflow-hidden shadow-2xl">
                                        <Sparkles className="absolute -right-6 -bottom-6 w-24 h-24 text-white/5 -rotate-12" />
                                        <p className="text-[10px] font-black text-indigo-300 uppercase tracking-[0.3em] mb-3">The Purpose</p>
                                        <p className="text-base text-white/90 italic relative z-10 font-bold leading-relaxed tracking-tight">
                                            "{goal.motivation}"
                                        </p>
                                    </div>
                                )}

                                <div className="space-y-5">
                                    <div className="flex items-center justify-between px-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em] leading-none">Milestones & KR</p>
                                        <p className="text-[10px] font-black text-indigo-400 bg-indigo-50 px-3 py-1 rounded-full uppercase leading-none border border-indigo-100 shadow-inner">
                                            {progress}% VELOCITY
                                        </p>
                                    </div>
                                    <div className="space-y-3">
                                        {keyResults.map((kr) => (
                                            <motion.div 
                                                layout
                                                key={kr._id} 
                                                className={clsx(
                                                    "flex items-center gap-4 group/kr p-4 rounded-[1.5rem] transition-all border-2",
                                                    kr.done ? "bg-emerald-50/20 border-emerald-100 shadow-inner" : "bg-white border-gray-100 hover:border-indigo-300 shadow-sm"
                                                )}
                                            >
                                                <button
                                                    onClick={() => toggleKR(kr._id)}
                                                    className={clsx(
                                                        'w-7 h-7 rounded-xl border-2 flex items-center justify-center transition-all flex-shrink-0 shadow-lg',
                                                        kr.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-200 bg-white hover:border-indigo-500 text-transparent hover:text-indigo-200'
                                                    )}
                                                >
                                                    <Check className="w-4 h-4" />
                                                </button>
                                                <span className={clsx('text-sm font-black transition-all leading-tight', kr.done ? 'line-through text-gray-400 italic' : 'text-gray-900')}>{kr.text}</span>
                                            </motion.div>
                                        ))}
                                    </div>
                                    
                                    {canEdit && (
                                        <div className="flex items-center gap-4 mt-6 bg-gray-50/50 p-3 rounded-[1.5rem] border-2 border-dashed border-gray-200 shadow-inner">
                                            <input
                                                value={newKR}
                                                onChange={e => setNewKR(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && addKeyResult()}
                                                placeholder="Define next milestone..."
                                                className="bg-transparent border-0 focus:ring-0 text-sm py-2 px-4 flex-1 font-black text-gray-900 placeholder:text-gray-300 tracking-tight"
                                                title="New objective"
                                            />
                                            <button onClick={addKeyResult} className="w-12 h-12 bg-gray-900 text-white rounded-2xl hover:bg-indigo-600 transition-all flex items-center justify-center shadow-xl active:scale-90" title="Add step">
                                                <Plus className="w-6 h-6" />
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {goal.celebration && (
                                    <div className="flex items-start gap-5 p-6 rounded-[2rem] bg-gradient-to-br from-emerald-50 to-white border-2 border-emerald-100 shadow-sm relative overflow-hidden group/reward">
                                        <div className="absolute right-0 top-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-700">
                                             <Sparkles className="w-20 h-20 text-emerald-600" />
                                        </div>
                                        <div className="w-12 h-12 rounded-2xl bg-white border-2 border-emerald-100 flex items-center justify-center shadow-md flex-shrink-0">
                                            <Gift className="w-6 h-6 text-emerald-500" />
                                        </div>
                                        <div className="relative z-10">
                                            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.25em] mb-1.5">Victory Reward</p>
                                            <p className="text-base text-emerald-900 font-black leading-tight tracking-tight">{goal.celebration}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}

export default function GoalsPage() {
    const [goals, setGoals] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [editGoal, setEditGoal] = useState<any>(null);
    const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'active'>('all');
    const { user } = useAuth();
    const canManageGoals = user?.role === 'admin' || user?.role === 'manager';

    async function fetchGoals() {
        setLoading(true);
        try {
            const { data } = await api.get('/api/goals');
            setGoals(data.goals);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchGoals(); }, []);

    const filtered = goals.filter(g => {
        if (filterStatus === 'completed') return g.progress === 100;
        if (filterStatus === 'active') return g.progress < 100;
        return true;
    });

    const stats = {
        total: goals.length,
        completed: goals.filter(g => g.progress === 100).length,
        avgProgress: goals.length ? Math.round(goals.reduce((a, b) => a + (b.progress || 0), 0) / goals.length) : 0,
        active: goals.filter(g => g.progress < 100).length
    };

    return (
        <div className="space-y-12 pb-24">
            {(showCreate || editGoal) && (
                <CreateGoalModal
                    editGoal={editGoal}
                    onClose={() => { setShowCreate(false); setEditGoal(null); }}
                    onSuccess={() => { setShowCreate(false); setEditGoal(null); fetchGoals(); }}
                />
            )}

            {/* Premium Motivational Hero */}
            <section className="relative overflow-hidden rounded-[3.5rem] bg-gray-900 border-4 border-white/5 shadow-2xl p-10 md:p-16">
                <div className="absolute top-0 right-0 p-12 opacity-10 pointer-events-none">
                    <Sparkles className="w-80 h-80 text-indigo-400 rotate-12 blur-2xl" />
                </div>
                <div className="absolute -bottom-32 -left-32 w-80 h-80 bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.05)_0%,transparent_70%)] pointer-events-none" />
                
                <div className="relative z-10 grid lg:grid-cols-2 gap-20 items-center">
                    <div className="space-y-10">
                        <motion.div 
                            initial={{ opacity: 0, x: -30 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-white/5 border-2 border-white/10 text-indigo-400 text-[11px] font-black uppercase tracking-[0.35em] shadow-inner backdrop-blur-md"
                        >
                            <Flame className="w-4 h-4 animate-pulse text-orange-400" /> Organizational Pulse
                        </motion.div>
                        
                        <div className="space-y-5">
                            <motion.h1 
                                initial={{ opacity: 0, y: 50 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-6xl md:text-8xl font-black text-white tracking-tighter leading-[0.85]"
                            >
                                Forge Your <br />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">Excellence.</span>
                            </motion.h1>
                            <motion.p 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.3 }}
                                className="text-gray-400 text-xl md:text-2xl font-medium max-w-lg leading-relaxed border-l-4 border-indigo-500/40 pl-6"
                            >
                                {stats.avgProgress > 80 ? "The zenith is within reach. Your collective velocity is setting new industry benchmarks." : 
                                 stats.avgProgress > 50 ? "Unstoppable momentum. Every objective hit is a stone laid in your empire's foundation." : 
                                 "The journey of a thousand miles begins here. Ignite your focus and conquer the day."}
                            </motion.p>
                        </div>

                        <div className="flex flex-wrap gap-6 pt-6">
                            {canManageGoals && (
                                <button 
                                    onClick={() => setShowCreate(true)}
                                    className="group relative px-12 py-6 bg-white text-gray-900 rounded-[2rem] font-black text-xs uppercase tracking-[0.25em] shadow-2xl shadow-indigo-500/10 hover:scale-105 transition-all flex items-center gap-4 active:scale-95"
                                >
                                    <Plus className="w-6 h-6 transition-transform group-hover:rotate-180 duration-700" /> Initiate Goal
                                    <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-r from-indigo-500 to-purple-500 opacity-0 group-hover:opacity-10 transition-opacity" />
                                </button>
                            )}
                            <div className="flex items-center gap-5 px-8 py-5 rounded-[2.5rem] bg-white/5 border-2 border-white/5 backdrop-blur-2xl shadow-inner">
                                <div className="flex -space-x-4">
                                    {goals.slice(0, 5).map((g, i) => (
                                        <div key={i} className="w-12 h-12 rounded-full border-4 border-gray-900 bg-gray-800 overflow-hidden shadow-2xl ring-2 ring-white/10 hover:scale-110 transition-transform cursor-pointer relative z-[10]">
                                            <img src={g.ownerId?.photoUrl || `https://ui-avatars.com/api/?name=${g.ownerId?.name}`} alt="" className="w-full h-full object-cover" />
                                        </div>
                                    ))}
                                </div>
                                <div className="border-l-2 border-white/10 pl-6">
                                    <p className="text-white font-black text-2xl leading-none tracking-tight">{stats.total}</p>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1.5">Strategic Ambitions</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                        <motion.div 
                            whileHover={{ y: -10, scale: 1.02 }}
                            className="card-glass border-white/5 p-10 space-y-5 hover:border-indigo-500/50 transition-all duration-500 shadow-2xl bg-white/5 backdrop-blur-3xl rounded-[3rem]"
                        >
                            <div className="w-14 h-14 rounded-3xl bg-indigo-500/20 flex items-center justify-center text-indigo-400 shadow-2xl shadow-indigo-500/20 ring-1 ring-white/10">
                                <TrendingUp className="w-7 h-7" />
                            </div>
                            <div>
                                <p className="text-5xl font-black text-white tracking-tighter leading-none">{stats.avgProgress}%</p>
                                <p className="text-[11px] font-black text-gray-500 uppercase tracking-[0.2em] mt-3">Global Velocity</p>
                            </div>
                        </motion.div>
                        
                        <motion.div 
                            whileHover={{ y: -10, scale: 1.02 }}
                            className="card-glass border-white/5 p-10 space-y-5 hover:border-emerald-500/50 transition-all duration-500 shadow-2xl bg-white/5 backdrop-blur-3xl rounded-[3rem]"
                        >
                            <div className="w-14 h-14 rounded-3xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-2xl shadow-emerald-500/20 ring-1 ring-white/10">
                                <Trophy className="w-7 h-7" />
                            </div>
                            <div>
                                <p className="text-5xl font-black text-white tracking-tighter leading-none">{stats.completed}</p>
                                <p className="text-[11px] font-black text-gray-500 uppercase tracking-[0.2em] mt-3">Victories Locked</p>
                            </div>
                        </motion.div>

                        <div className="card-glass border-white/5 p-10 col-span-2 space-y-8 bg-white/5 backdrop-blur-3xl rounded-[3rem] shadow-2xl overflow-hidden relative">
                             <div className="absolute top-0 right-0 p-8 opacity-5">
                                 <Zap className="w-32 h-32 text-white" />
                             </div>
                             <div className="flex items-center justify-between relative z-10">
                                <div>
                                    <h3 className="text-white font-black text-lg uppercase tracking-widest leading-none">Achievement Flux</h3>
                                    <p className="text-[11px] text-gray-500 font-bold uppercase tracking-widest mt-1.5">Real-time organizational heat</p>
                                </div>
                                <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-emerald-500/15 border-2 border-emerald-500/30 text-emerald-400 text-[11px] font-black uppercase tracking-widest">
                                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" /> Ascending
                                </div>
                             </div>
                             <div className="group flex gap-2.5 items-end h-28 relative z-10">
                                {[45,70,55,95,65,85,98,75,90,100,80,95,90,100,85].map((h, i) => (
                                    <motion.div 
                                        key={i}
                                        initial={{ height: 0 }}
                                        animate={{ height: `${h}%` }}
                                        transition={{ delay: i * 0.04, duration: 1, ease: "circOut" }}
                                        className="flex-1 bg-gradient-to-t from-indigo-500/30 via-indigo-400 to-indigo-300 rounded-t-xl group-hover:from-indigo-500/50 group-hover:to-white transition-all cursor-crosshair relative shadow-lg"
                                    >
                                        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white text-gray-900 text-[9px] font-black px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100 shadow-2xl">
                                            {h}%
                                        </div>
                                    </motion.div>
                                ))}
                             </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Strategic Roadmap Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 px-2">
                <div className="space-y-2">
                    <h2 className="text-3xl font-black text-gray-900 tracking-tighter flex items-center gap-4">
                        Strategic Roadmap
                        <motion.div 
                            animate={{ scale: [1, 1.2, 1] }} 
                            transition={{ repeat: Infinity, duration: 2 }}
                            className="w-3 h-3 rounded-full bg-indigo-500 shadow-lg shadow-indigo-200" 
                        />
                    </h2>
                    <p className="text-[11px] font-black text-gray-400 uppercase tracking-[0.3em]">Operational focus & velocity analysis</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4">
                    <div className="relative group">
                        <Filter className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-hover:text-indigo-600 transition-colors" />
                        <select 
                            title="Filter objectives"
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value as any)}
                            className="bg-white border-2 border-gray-100 rounded-[1.5rem] pl-14 pr-14 py-4 text-xs font-black text-gray-800 shadow-xl shadow-gray-200/20 transition-all focus:border-indigo-600 focus:ring-0 appearance-none min-w-[280px] uppercase tracking-widest cursor-pointer"
                        >
                            <option value="all">Full Strategic Scope</option>
                            <option value="completed">Unlocked Achievements</option>
                            <option value="active">Active Campaigns</option>
                        </select>
                        <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none group-hover:translate-y-[-40%] transition-transform" />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="py-48 flex flex-col items-center justify-center gap-8">
                    <div className="relative">
                        <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                            className="w-24 h-24 border-8 border-indigo-100 border-t-indigo-600 rounded-full"
                        />
                        <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-indigo-600 animate-pulse" />
                    </div>
                    <div className="text-center space-y-2">
                        <p className="text-sm font-black text-gray-900 uppercase tracking-[0.4em]">Synchronizing Excellence</p>
                        <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest">Aggregating live performance streams</p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
                    <AnimatePresence mode="popLayout">
                        {filtered.map((g, i) => (
                            <motion.div
                                key={g._id}
                                layout
                                initial={{ opacity: 0, scale: 0.85, y: 30 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.85, y: -30 }}
                                transition={{ delay: i * 0.08, type: "spring", stiffness: 100 }}
                            >
                                <GoalCard 
                                    goal={g} 
                                    onProgressUpdate={fetchGoals} 
                                    onEdit={() => setEditGoal(g)} 
                                    canEdit={canManageGoals || g.ownerId?._id === user?._id} 
                                />
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {filtered.length === 0 && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="col-span-full py-40 flex flex-col items-center justify-center text-center space-y-8"
                        >
                            <div className="w-32 h-32 rounded-[3rem] bg-gray-50 flex items-center justify-center text-gray-200 border-4 border-dashed border-gray-100 shadow-inner">
                                <Target className="w-16 h-16" />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-3xl font-black text-gray-900 tracking-tighter">Territory Unexplored</h3>
                                <p className="text-sm text-gray-400 font-bold uppercase tracking-widest max-w-xs mx-auto">No missions match your current strategic filters.</p>
                            </div>
                        </motion.div>
                    )}
                </div>
            )}
        </div>
    );
}
