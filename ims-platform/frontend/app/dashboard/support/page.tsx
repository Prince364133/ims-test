'use client';

import { useEffect, useState } from 'react';
import { LifeBuoy, Plus, MessageSquare, Clock, Send, Loader2, X, Search, ArrowRight, ExternalLink, Globe, Settings, CreditCard, FolderKanban, Users, ShieldCheck, FileText, Sparkles, ChevronRight, ChevronDown, CheckCircle2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import api from '../../../lib/api';
import { useSettings } from '../../../lib/settings-context';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import clsx from 'clsx';

const CATEGORY_ICONS: Record<string, any> = {
    'Getting Started': Globe,
    'Account Settings': Settings,
    'Billing': CreditCard,
    'Projects': FolderKanban,
    'CRM': Users,
    'HR': Users,
    'Finance': CreditCard,
    'Security': ShieldCheck,
    'Other': FileText
};

const STATUS_COLORS: Record<string, string> = { 
    open: 'text-amber-600 bg-amber-50 border-amber-100', 
    in_progress: 'text-blue-600 bg-blue-50 border-blue-100', 
    waiting_on_customer: 'text-purple-600 bg-purple-50 border-purple-100', 
    resolved: 'text-emerald-600 bg-emerald-50 border-emerald-100', 
    closed: 'text-slate-500 bg-slate-50 border-slate-100' 
};

function NewTicketModal({ onClose, onSuccess }: any) {
    const [form, setForm] = useState({ subject: '', description: '', category: 'other', priority: 'medium' });
    const [loading, setLoading] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault(); setLoading(true);
        try {
            const { data } = await api.post('/api/support/tickets', form);
            toast.success(`Ticket created! You have ${data.remaining} tickets remaining this month.`);
            onSuccess();
        } catch (err: any) {
            const msg = err?.response?.data?.error;
            toast.error(msg || 'Failed to create ticket');
        }
        setLoading(false);
    };

    return (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
            <motion.form 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                onSubmit={submit} 
                className="bg-white border border-slate-100 rounded-[2rem] p-8 w-full max-w-lg shadow-2xl space-y-6"
            >
                <div className="flex items-center justify-between pb-2">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tighter">Raise Support Ticket</h2>
                        <p className="text-xs text-slate-500 font-medium">Describe your issue and we&apos;ll get back to you shortly.</p>
                    </div>
                    <button type="button" onClick={onClose} title="Close Modal" aria-label="Close" className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Subject</label>
                        <input 
                            value={form.subject} 
                            onChange={e => setForm(p => ({ ...p, subject: e.target.value }))} 
                            required 
                            placeholder="What can we help you with?" 
                            className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-indigo-100 placeholder-slate-300 transition-all" 
                        />
                    </div>
                    
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Detailed Description</label>
                        <textarea 
                            value={form.description} 
                            onChange={e => setForm(p => ({ ...p, description: e.target.value }))} 
                            required 
                            rows={4} 
                            placeholder="Provide as much detail as possible..." 
                            className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-indigo-100 placeholder-slate-300 transition-all resize-none" 
                        />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Category</label>
                            <select 
                                value={form.category} 
                                onChange={e => setForm(p => ({ ...p, category: e.target.value }))} 
                                title="Select Issue Category"
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3.5 text-slate-900 text-sm font-bold focus:ring-2 focus:ring-indigo-100 outline-none appearance-none"
                            >
                                {['billing', 'technical', 'feature_request', 'account', 'other'].map(c => <option key={c} value={c}>{c.replace('_', ' ').toUpperCase()}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Priority</label>
                            <select 
                                value={form.priority} 
                                onChange={e => setForm(p => ({ ...p, priority: e.target.value }))} 
                                title="Select Issue Priority"
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3.5 text-slate-900 text-sm font-bold focus:ring-2 focus:ring-indigo-100 outline-none appearance-none"
                            >
                                {['low', 'medium', 'high', 'critical'].map(p => <option key={p} value={p}>{p.toUpperCase()}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-slate-50">
                    <button type="button" onClick={onClose} className="flex-1 py-3.5 text-slate-500 font-bold text-sm hover:bg-slate-50 rounded-2xl transition-all">Cancel Request</button>
                    <button 
                        type="submit" 
                        disabled={loading} 
                        title="Submit Support Ticket"
                        className="flex-[1.5] py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-sm font-black transition-all flex items-center justify-center gap-2 shadow-xl shadow-indigo-100 active:scale-95 disabled:opacity-50"
                    >
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        Submit Ticket
                    </button>
                </div>
            </motion.form>
        </div>
    );
}

export default function SupportPage() {
    const { platform } = useSettings();
    const [tickets, setTickets] = useState<any[]>([]);
    const [docs, setDocs] = useState<any>({});
    const [loading, setLoading] = useState(true);
    const [showNew, setShowNew] = useState(false);
    const [usage, setUsage] = useState({ used: 0, limit: 9 });
    const [search, setSearch] = useState('');
    const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
    const [replyText, setReplyText] = useState('');
    const [replying, setReplying] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const [{ data: tData }, { data: dData }] = await Promise.all([
                api.get('/api/support/tickets'),
                api.get('/api/docs')
            ]);
            setTickets(tData.tickets);
            setUsage({ used: tData.monthlyUsed, limit: tData.monthlyLimit });
            setDocs(dData.documents || {});
        } catch { toast.error('Failed to load support data'); }
        setLoading(false);
    };

    const handleReply = async (ticketId: string) => {
        if (!replyText.trim()) return;
        setReplying(true);
        try {
            const { data } = await api.post(`/api/support/tickets/${ticketId}/reply`, { text: replyText });
            setTickets(prev => prev.map(t => t._id === ticketId ? data.ticket : t));
            setReplyText('');
            toast.success('Reply sent');
        } catch {
            toast.error('Failed to send reply');
        } finally {
            setReplying(false);
        }
    };

    useEffect(() => { load(); }, []);

    const docCategories = Object.keys(docs).slice(0, 4);

    return (
        <div className="max-w-7xl mx-auto space-y-12 pb-20 animate-in fade-in duration-700">
            <Toaster position="top-center" />
            {showNew && <NewTicketModal onClose={() => setShowNew(false)} onSuccess={() => { setShowNew(false); load(); }} />}

            {/* Support Hero Section */}
            <div className="relative pt-8 pb-12 flex flex-col items-center text-center">
                <div className="mb-6 w-16 h-16 bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-[2rem] flex items-center justify-center shadow-indigo-100 shadow-2xl ring-8 ring-indigo-50">
                    <LifeBuoy className="w-8 h-8" />
                </div>
                <h1 className="text-5xl font-extrabold text-slate-900 tracking-tighter leading-tight mb-4">
                    How can we help?
                </h1>
                <p className="text-slate-500 font-medium max-w-lg mb-10">
                    Search our documentation for instant answers or raise a support ticket to speak with our experts.
                </p>

                <div className="w-full max-w-2xl relative group">
                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                    <input 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search for documentation, guides, or help articles..."
                        aria-label="Search documentation"
                        className="w-full h-16 pl-14 pr-6 bg-white border-none rounded-[2rem] shadow-xl shadow-slate-200/50 text-lg font-medium focus:ring-4 focus:ring-indigo-50 transition-all placeholder-slate-300"
                    />
                    {search && (
                        <Link 
                            href={`/dashboard/docs?search=${encodeURIComponent(search)}`}
                            className="absolute right-4 top-1/2 -translate-y-1/2 bg-indigo-600 text-white px-6 py-2.5 rounded-2xl text-sm font-black flex items-center gap-2 hover:bg-indigo-700 transition-all"
                        >
                            Search Docs <ArrowRight className="w-4 h-4" />
                        </Link>
                    )}
                </div>
            </div>

            {/* Quick Self-Service Categories */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {docCategories.length > 0 ? docCategories.map(cat => {
                    const Icon = CATEGORY_ICONS[cat] || FileText;
                    return (
                        <Link 
                            key={cat} 
                            href={`/dashboard/docs?slug=${docs[cat][0]?.slug}`}
                            className="group bg-white border border-slate-100 p-8 rounded-[2.5rem] hover:ring-2 hover:ring-indigo-100 transition-all hover:-translate-y-1 shadow-sm hover:shadow-xl hover:shadow-indigo-50"
                        >
                            <div className="w-12 h-12 bg-slate-50 group-hover:bg-indigo-50 text-slate-400 group-hover:text-indigo-600 rounded-2xl flex items-center justify-center transition-colors mb-6">
                                <Icon className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-extrabold text-slate-900 tracking-tight leading-tight mb-2 group-hover:text-indigo-600 transition-colors">
                                {cat} Guide
                            </h3>
                            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                                View Articles <ExternalLink className="w-3 h-3" />
                            </p>
                        </Link>
                    );
                }) : (
                    Array(4).fill(0).map((_, i) => (
                        <div key={i} className="h-48 bg-white border border-slate-100 rounded-[2.5rem] animate-pulse" />
                    ))
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 min-h-0">
                {/* Support Sidebar: Quota & New Ticket */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-white border border-slate-100 rounded-[2.5rem] p-10 shadow-sm sticky top-8">
                        <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                                <Plus className="w-6 h-6" />
                            </div>
                            <div>
                                <h4 className="text-lg font-black text-slate-900 tracking-tight leading-none">New Request</h4>
                                <p className="text-xs text-slate-400 font-bold mt-1">Need a human response?</p>
                            </div>
                        </div>

                        {/* Quota Progress */}
                        <div className="mb-10">
                            <div className="flex items-center justify-between mb-3 px-1">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Monthly Quota</span>
                                <span className={clsx("text-xs font-black", usage.used >= usage.limit ? "text-red-600" : "text-indigo-600")}>
                                    {usage.used} / {usage.limit}
                                </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${Math.min((usage.used / usage.limit) * 100, 100)}%` }}
                                    className={clsx("h-full rounded-full transition-all duration-1000", usage.used >= usage.limit ? "bg-red-500" : "bg-indigo-600")}
                                />
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2 ml-1 italic font-medium leading-relaxed">
                                {usage.limit - usage.used} tickets remaining this month.
                            </p>
                        </div>

                        <button 
                            onClick={() => setShowNew(true)} 
                            disabled={usage.used >= usage.limit}
                            className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:cursor-not-allowed text-white text-sm font-black rounded-2xl transition-all shadow-xl shadow-indigo-100 active:scale-95 flex items-center justify-center gap-2"
                        >
                            <Send className="w-4 h-4" /> Raise Support Ticket
                        </button>
                    </div>
                </div>

                {/* Ticket Activity List */}
                <div className="lg:col-span-8">
                    <div className="flex items-center justify-between mb-8 px-4">
                        <div className="flex items-center gap-3">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ticket History</span>
                            <div className="h-4 w-[1px] bg-slate-200" />
                            <span className="text-xs text-slate-500 font-bold">{tickets.length} Active Requests</span>
                        </div>
                    </div>

                    <div className="space-y-4 pb-20">
                        {loading ? (
                            Array(3).fill(0).map((_, i) => <div key={i} className="h-32 bg-white border border-slate-100 rounded-[2.5rem] animate-pulse" />)
                        ) : tickets.length === 0 ? (
                            <div className="text-center py-32 bg-white border border-slate-50 rounded-[2.5rem]">
                                <div className="w-20 h-20 bg-slate-50 text-slate-200 rounded-[2rem] flex items-center justify-center mx-auto mb-6">
                                    <MessageSquare className="w-10 h-10" />
                                </div>
                                <h3 className="text-xl font-black text-slate-900 tracking-tight">No active tickets</h3>
                                <p className="mt-2 text-sm text-slate-400 font-medium">Create your first ticket if you need specialized help.</p>
                            </div>
                        ) : tickets.map(t => (
                            <div 
                                key={t._id} 
                                className={clsx(
                                    "bg-white border transition-all duration-300 rounded-[2.5rem] overflow-hidden",
                                    expandedTicket === t._id ? "ring-2 ring-indigo-50 border-indigo-100 shadow-xl shadow-indigo-100/20" : "border-slate-100 hover:shadow-lg hover:shadow-slate-100 shadow-sm"
                                )}
                            >
                                <button 
                                    onClick={() => setExpandedTicket(expandedTicket === t._id ? null : t._id)}
                                    className="w-full text-left p-10 flex items-start gap-8"
                                >
                                    <div className={clsx(
                                        "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-colors",
                                        expandedTicket === t._id ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100" : "bg-slate-50 text-slate-400"
                                    )}>
                                        <MessageSquare className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-2 flex-wrap">
                                            <span className={clsx("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border", STATUS_COLORS[t.status])}>
                                                {t.status.replace(/_/g, ' ')}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{t.category}</span>
                                            <div className="w-1 h-1 bg-slate-200 rounded-full" />
                                            <span className="text-[10px] text-slate-400 font-bold">{new Date(t.createdAt).toLocaleDateString()}</span>
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-900 tracking-tight line-clamp-1">{t.subject}</h3>
                                        <p className="text-sm text-slate-500 mt-2 line-clamp-1 font-medium italic">&quot;{t.description}&quot;</p>
                                    </div>
                                    <div className="mt-6">
                                        {expandedTicket === t._id ? <ChevronDown className="w-6 h-6 text-indigo-600" /> : <ChevronRight className="w-6 h-6 text-slate-300" />}
                                    </div>
                                </button>

                                <AnimatePresence>
                                    {expandedTicket === t._id && (
                                        <motion.div 
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            className="border-t border-slate-50 bg-slate-50/20"
                                        >
                                            <div className="p-10 pb-6 space-y-8 max-w-4xl mx-auto">
                                                {/* Initial Description */}
                                                <div className="flex gap-4">
                                                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400 flex-shrink-0">YOU</div>
                                                    <div className="bg-white p-5 rounded-2xl rounded-tl-none border border-slate-100 text-sm font-medium text-slate-700 shadow-sm leading-relaxed">
                                                        {t.description}
                                                    </div>
                                                </div>

                                                {/* Messages Loop */}
                                                {(t.messages || []).map((m: any, idx: number) => (
                                                    <div key={idx} className={clsx("flex gap-4", m.senderRole === 'admin' ? "flex-row-reverse" : "flex-row")}>
                                                        <div className={clsx(
                                                            "w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0 shadow-sm",
                                                            m.senderRole === 'admin' ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-400"
                                                        )}>
                                                            {m.senderRole === 'admin' ? 'IMS' : 'YOU'}
                                                        </div>
                                                        <div className={clsx(
                                                            "p-5 rounded-2xl text-sm font-medium shadow-sm leading-relaxed max-w-[80%]",
                                                            m.senderRole === 'admin' 
                                                                ? "bg-indigo-50 border border-indigo-100 text-indigo-900 rounded-tr-none" 
                                                                : "bg-white border border-slate-100 text-slate-700 rounded-tl-none"
                                                        )}>
                                                            {m.text}
                                                        </div>
                                                    </div>
                                                ))}

                                                {/* Reply Area */}
                                                <div className="pt-10 flex items-center gap-4 border-t border-slate-50">
                                                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400 flex-shrink-0 animate-pulse">YOU</div>
                                                    <div className="flex-1 relative">
                                                        <input 
                                                            value={replyText}
                                                            onChange={e => setReplyText(e.target.value)}
                                                            onKeyPress={e => e.key === 'Enter' && handleReply(t._id)}
                                                            placeholder="Type your reply here..."
                                                            className="w-full h-12 pl-6 pr-14 bg-white border border-slate-100 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-indigo-100 shadow-sm transition-all"
                                                        />
                                                        <button 
                                                            onClick={() => handleReply(t._id)}
                                                            disabled={!replyText.trim() || replying}
                                                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-indigo-600 text-white rounded-xl flex items-center justify-center disabled:opacity-50 transition-all shadow-lg shadow-indigo-100"
                                                        >
                                                            {replying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            
            <style jsx>{`
                :global(.custom-scrollbar::-webkit-scrollbar) { width: 5px; }
                :global(.custom-scrollbar::-webkit-scrollbar-track) { background: transparent; }
                :global(.custom-scrollbar::-webkit-scrollbar-thumb) { background: #f3f4f6; border-radius: 10px; }
            `}</style>
        </div>
    );
}
