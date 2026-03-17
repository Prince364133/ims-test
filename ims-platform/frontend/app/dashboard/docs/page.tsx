'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
    BookOpen, Search, Globe, Plus, Trash2, Edit2, LayoutDashboard,
    FolderKanban, CheckSquare, Users, CreditCard, Bell, Settings,
    FileText, ShieldCheck, HelpCircle, Save, X, Loader2,
    ChevronRight, ChevronDown, Clock, BarChart, Share2, Printer,
    MessageSquare, ThumbsUp, ThumbsDown, ArrowLeft, ArrowRight,
    Search as SearchIcon, List, Eye, EyeOff, Sparkles, Hash
} from 'lucide-react';
import { useSettings } from '../../../lib/settings-context';
import { useAuth } from '../../../lib/auth-context';
import api from '../../../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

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

export default function DocsPage() {
    const { company, platform } = useSettings();
    const { user } = useAuth();
    const companyName = company?.companyName || 'Our Company';
    const platformName = platform?.platformName || 'Management System';

    const [search, setSearch] = useState('');
    const [activeSlug, setActiveSlug] = useState<string | null>(null);
    const [documents, setDocuments] = useState<any>({});
    const [loading, setLoading] = useState(true);
    const [expandedCats, setExpandedCats] = useState<string[]>([]);

    const [isEditing, setIsEditing] = useState(false);
    const [editDoc, setEditDoc] = useState<any>(null); // null if creating
    const [formData, setFormData] = useState({ title: '', category: 'Getting Started', content: '', published: true });
    const [saving, setSaving] = useState(false);
    const [toc, setToc] = useState<{ id: string, text: string, level: number }[]>([]);

    const contentRef = useRef<HTMLDivElement>(null);
    const isAdminOrHR = user?.role === 'admin' || user?.role === 'hr';

    useEffect(() => {
        fetchDocs();
    }, []);

    useEffect(() => {
        if (editDoc?.content) {
            const headings = editDoc.content.match(/^#{1,3}\s+.+$/gm) || [];
            const tocData = headings.map((h: string) => {
                const level = h.match(/^#+/)?.[0].length || 1;
                const text = h.replace(/^#+\s+/, '');
                const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                return { id, text, level };
            });
            setToc(tocData);
        } else {
            setToc([]);
        }
    }, [editDoc]);

    const fetchDocs = async () => {
        try {
            setLoading(true);
            const res = await api.get('/api/docs');
            setDocuments(res.data.documents || {});
            
            const cats = Object.keys(res.data.documents || {});
            setExpandedCats(cats);

            if (!activeSlug && cats.length > 0) {
                const firstCat = cats[0];
                if (res.data.documents[firstCat]?.[0]) {
                    setActiveSlug(res.data.documents[firstCat][0].slug);
                    setEditDoc(res.data.documents[firstCat][0]);
                }
            }
        } catch (error) {
            toast.error('Failed to load documents');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!formData.title || !formData.content) return toast.error('Title and content are required');
        try {
            setSaving(true);
            if (editDoc && editDoc._id) {
                const res = await api.put(`/api/docs/${editDoc._id}`, formData);
                toast.success('Document updated');
                setEditDoc(res.data.document);
            } else {
                const res = await api.post('/api/docs', formData);
                toast.success('Document created');
                setEditDoc(res.data.document);
                setActiveSlug(res.data.document.slug);
            }
            setIsEditing(false);
            fetchDocs();
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to save document');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this document?')) return;
        try {
            await api.delete(`/api/docs/${id}`);
            toast.success('Document deleted');
            if (editDoc?._id === id) {
                setActiveSlug(null);
                setEditDoc(null);
            }
            fetchDocs();
        } catch (error) {
            toast.error('Failed to delete document');
        }
    };

    const openCreate = () => {
        setEditDoc(null);
        setFormData({ title: '', category: 'Getting Started', content: '', published: true });
        setIsEditing(true);
    };

    const openEdit = (doc: any) => {
        setEditDoc(doc);
        setFormData({
            title: doc.title,
            category: doc.category,
            content: doc.content,
            published: doc.published
        });
        setIsEditing(true);
    };

    const viewActiveDoc = async (slug: string) => {
        if (isEditing) setIsEditing(false);
        setActiveSlug(slug);
        try {
            const res = await api.get(`/api/docs/${slug}`);
            setEditDoc(res.data.document);
            if (contentRef.current) contentRef.current.scrollTop = 0;
        } catch (error) {
            toast.error('Failed to load document details');
        }
    };

    const toggleCat = (cat: string) => {
        setExpandedCats(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
    };

    const filteredDocs = useMemo(() => {
        const result: any = {};
        Object.keys(documents).forEach(cat => {
            const matches = documents[cat].filter((doc: any) => 
                doc.title.toLowerCase().includes(search.toLowerCase()) || 
                cat.toLowerCase().includes(search.toLowerCase())
            );
            if (matches.length > 0) result[cat] = matches;
        });
        return result;
    }, [documents, search]);

    const categories = Object.keys(filteredDocs);

    return (
        <div className="flex flex-col h-[calc(100vh-100px)] animate-in fade-in duration-500 overflow-hidden">
            {/* Header section with search integrated more smoothly */}
            <div className="flex items-center justify-between mb-8 px-2">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-2xl flex items-center justify-center shadow-indigo-200 shadow-xl ring-4 ring-indigo-50">
                        <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                            Knowledge Base
                            <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest border border-indigo-100">Enterprise</span>
                        </h1>
                        <p className="text-sm text-gray-500 font-medium">Documentation & Resource Center</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="relative group">
                        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-indigo-600 transition-colors" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Find documentation..."
                            className="w-80 h-11 pl-11 pr-4 bg-gray-50 border-none rounded-2xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-indigo-100 placeholder-gray-400 transition-all shadow-sm group-hover:bg-gray-100"
                        />
                        {search && (
                            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    {isAdminOrHR && !isEditing && (
                        <button onClick={openCreate} className="h-11 px-6 bg-gray-900 text-white rounded-2xl text-sm font-bold flex items-center gap-2 hover:bg-black transition-all shadow-lg active:scale-95">
                            <Plus className="w-5 h-5" /> New Article
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 flex gap-8 overflow-hidden min-h-0">
                {/* Navigation Sidebar */}
                <aside className="w-72 flex flex-col gap-6 overflow-hidden">
                    <div className="bg-white/50 border border-gray-100 rounded-3xl p-2 flex-1 flex flex-col min-h-0">
                        <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
                            <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Directory</span>
                            <BarChart className="w-3.5 h-3.5 text-gray-300" />
                        </div>
                        
                        <div className="flex-1 overflow-y-auto px-1 py-4 space-y-2 custom-scrollbar min-h-0">
                            {loading ? (
                                Array(6).fill(0).map((_, i) => (
                                    <div key={i} className="h-10 w-full bg-gray-50 rounded-xl animate-pulse mb-2" />
                                ))
                            ) : categories.length === 0 ? (
                                <div className="text-center py-20 px-6">
                                    <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-gray-300">
                                        <Search className="w-6 h-6" />
                                    </div>
                                    <p className="text-sm font-medium text-gray-500">No matches found</p>
                                    <p className="text-[10px] text-gray-400 mt-1">Try broadening your search criteria</p>
                                </div>
                            ) : (
                                categories.map(category => (
                                    <div key={category} className="space-y-1">
                                        <button 
                                            onClick={() => toggleCat(category)}
                                            className="w-full flex items-center justify-between px-4 py-2 hover:bg-gray-50 rounded-xl group transition-colors"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-7 h-7 bg-white border border-gray-100 rounded-lg flex items-center justify-center text-gray-400 group-hover:text-indigo-600 transition-colors">
                                                    {CATEGORY_ICONS[category] ? React.createElement(CATEGORY_ICONS[category], { className: "w-3.5 h-3.5" }) : <FileText className="w-3.5 h-3.5" />}
                                                </div>
                                                <span className="text-[13px] font-bold text-gray-700">{category}</span>
                                            </div>
                                            {expandedCats.includes(category) ? <ChevronDown className="w-3.5 h-3.5 text-gray-300" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-300" />}
                                        </button>
                                        
                                        <AnimatePresence>
                                            {expandedCats.includes(category) && (
                                                <motion.div 
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden space-y-1 pl-4 pr-1"
                                                >
                                                    {filteredDocs[category].map((doc: any) => (
                                                        <button
                                                            key={doc.slug}
                                                            onClick={() => viewActiveDoc(doc.slug)}
                                                            className={clsx(
                                                                "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium transition-all group border text-left",
                                                                activeSlug === doc.slug && !isEditing
                                                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100"
                                                                    : "text-gray-600 hover:text-indigo-600 hover:border-indigo-100 hover:bg-indigo-50 border-transparent"
                                                            )}
                                                        >
                                                            <div className={clsx("w-1.5 h-1.5 rounded-full transition-all", activeSlug === doc.slug ? "bg-white scale-125" : "bg-gray-300 group-hover:bg-indigo-400")} />
                                                            <span className="truncate">{doc.title}</span>
                                                        </button>
                                                    ))}
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                    
                    <div className="bg-indigo-600 rounded-3xl p-5 text-white relative overflow-hidden group shadow-xl shadow-indigo-100">
                        <div className="relative z-10">
                            <h4 className="text-sm font-black mb-1">Need specialized help?</h4>
                            <p className="text-xs text-indigo-100 opacity-90 mb-4 font-medium leading-relaxed">Our support engineers are available for priority assistance.</p>
                            <button className="w-full bg-white text-indigo-600 py-2.5 rounded-xl text-xs font-black shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
                                Open a Ticket
                            </button>
                        </div>
                        <Sparkles className="absolute -right-4 -bottom-4 w-24 h-24 text-indigo-500/20 rotate-12 group-hover:scale-110 transition-transform duration-700" />
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="flex-1 flex gap-8 min-w-0">
                    <div className="flex-1 bg-white border border-gray-100 rounded-[2.5rem] flex flex-col overflow-hidden shadow-2xl shadow-gray-200/50">
                        {isEditing ? (
                            <div className="flex flex-col h-full overflow-hidden">
                                <div className="px-10 py-6 border-b border-gray-50 flex items-center justify-between bg-gray-50/30">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white border border-gray-100 rounded-xl flex items-center justify-center text-gray-400">
                                            <Edit2 className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-black text-gray-900 leading-none">
                                                {editDoc ? 'Edit Article' : 'Draft New Article'}
                                            </h2>
                                            <p className="text-xs text-gray-500 font-medium mt-1">Markdown support enabled</p>
                                        </div>
                                    </div>
                                    <button onClick={() => setIsEditing(false)} className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-gray-900 transition-colors">
                                        <X className="w-6 h-6" />
                                    </button>
                                </div>
                                <div className="flex-1 overflow-y-auto px-10 py-8 custom-scrollbar space-y-8">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Article Headline</label>
                                        <input
                                            value={formData.title}
                                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                                            className="w-full text-2xl font-black placeholder:text-gray-200 border-none focus:ring-0 px-0 h-auto"
                                            placeholder="Enter a descriptive title..."
                                        />
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-8 pt-4 border-t border-gray-50">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Knowledge Category</label>
                                            <div className="relative">
                                                <select
                                                    value={formData.category}
                                                    onChange={e => setFormData({ ...formData, category: e.target.value })}
                                                    className="w-full h-11 bg-gray-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-100"
                                                >
                                                    {Object.keys(CATEGORY_ICONS).map(c => <option key={c} value={c}>{c}</option>)}
                                                </select>
                                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                                            </div>
                                        </div>
                                        <div className="flex flex-col justify-end pb-1">
                                            <div className="flex items-center gap-3">
                                                <button 
                                                    onClick={() => setFormData({ ...formData, published: !formData.published })}
                                                    className={clsx(
                                                        "w-11 h-6 rounded-full p-1 transition-all duration-300",
                                                        formData.published ? "bg-indigo-600" : "bg-gray-200"
                                                    )}
                                                >
                                                    <div className={clsx("w-4 h-4 bg-white rounded-full transition-all duration-300", formData.published ? "translate-x-5" : "translate-x-0")} />
                                                </button>
                                                <span className="text-sm font-bold text-gray-700">Display publically</span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-2 pt-4 border-t border-gray-50">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Article Content</label>
                                        <textarea
                                            value={formData.content}
                                            onChange={e => setFormData({ ...formData, content: e.target.value })}
                                            className="w-full h-[500px] p-6 bg-gray-50/50 rounded-3xl text-[15px] font-medium leading-relaxed border-none focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-300 resize-none custom-scrollbar"
                                            placeholder="# Heading&#10;&#10;Start writing your guide here using markdown. Professional documentation should be clear, concise, and structured."
                                        />
                                    </div>
                                </div>
                                <div className="px-10 py-6 border-t border-gray-50 bg-gray-50/30 flex justify-between items-center">
                                    {editDoc && (
                                        <button onClick={() => handleDelete(editDoc._id)} className="h-11 px-6 text-red-500 font-bold text-sm hover:bg-red-50 rounded-xl transition-all flex items-center gap-2">
                                            <Trash2 className="w-4 h-4" /> Delete Article
                                        </button>
                                    )}
                                    <div className="flex items-center gap-4 ml-auto">
                                        <button onClick={() => setIsEditing(false)} className="h-11 px-6 text-gray-500 font-bold text-sm hover:bg-gray-100 rounded-xl transition-all">Cancel</button>
                                        <button onClick={handleSave} disabled={saving} className="h-11 px-8 bg-indigo-600 text-white rounded-xl text-sm font-black flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg active:scale-95 disabled:opacity-50">
                                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                            Publish Content
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : editDoc ? (
                            <div className="flex flex-col h-full overflow-hidden">
                                <div className="px-10 py-8 border-b border-gray-50 min-h-[140px] flex items-center">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-3">
                                            <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-100">{editDoc.category}</span>
                                            {!editDoc.published && <span className="px-3 py-1 bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-amber-100 flex items-center gap-1.5"><EyeOff className="w-3 h-3" /> Draft</span>}
                                        </div>
                                        <h2 className="text-4xl font-black text-gray-900 tracking-tight leading-tight truncate">
                                            {editDoc.title}
                                        </h2>
                                        <div className="flex items-center gap-6 mt-4 text-xs font-bold text-gray-400">
                                            <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 6 min read</div>
                                            <div className="flex items-center gap-1.5"><Eye className="w-3.5 h-3.5" /> 1.2k views</div>
                                            <div className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> By {editDoc.createdBy?.name || 'System Support'}</div>
                                        </div>
                                    </div>
                                    {isAdminOrHR && (
                                        <button onClick={() => openEdit(editDoc)} className="h-11 w-11 flex items-center justify-center bg-gray-50 text-gray-400 hover:text-gray-900 border border-transparent hover:border-gray-200 rounded-2xl transition-all shadow-sm">
                                            <Edit2 className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                                <div ref={contentRef} className="flex-1 overflow-y-auto px-10 py-10 custom-scrollbar">
                                    <div className="max-w-3xl mx-auto">
                                        <div className="prose prose-indigo max-w-none prose-h1:font-black prose-h1:text-4xl prose-h2:font-black prose-h2:text-2xl prose-h2:mt-10 prose-h2:pb-2 prose-h2:border-b prose-h3:font-bold prose-p:text-gray-600 prose-p:leading-relaxed prose-li:text-gray-600 prose-code:text-indigo-600 prose-code:bg-indigo-50 prose-code:px-1 prose-code:rounded prose-img:rounded-3xl prose-blockquote:border-l-4 prose-blockquote:border-indigo-600 prose-blockquote:bg-gray-50 prose-blockquote:py-1 prose-blockquote:px-6 prose-blockquote:rounded-r-2xl prose-blockquote:italic text-gray-700 whitespace-pre-wrap">
                                            {editDoc.content}
                                        </div>
                                        
                                        <div className="mt-20 pt-10 border-t border-gray-100 flex flex-col items-center">
                                            <div className="bg-gray-50 rounded-3xl p-8 w-full max-w-2xl text-center">
                                                <h4 className="text-lg font-black text-gray-900 mb-2">Was this article helpful?</h4>
                                                <p className="text-sm text-gray-500 mb-6 font-medium">Your feedback helps us improve our documentation for everyone.</p>
                                                <div className="flex justify-center gap-6">
                                                    <button className="flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-700 hover:border-indigo-600 hover:text-indigo-600 transition-all shadow-sm hover:shadow-md">
                                                        <ThumbsUp className="w-4 h-4" /> Yes
                                                    </button>
                                                    <button className="flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-700 hover:border-indigo-600 hover:text-indigo-600 transition-all shadow-sm hover:shadow-md">
                                                        <ThumbsDown className="w-4 h-4" /> No
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            <div className="flex gap-4 mt-12 mb-20">
                                                <button className="p-3 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-xl transition-all"><Share2 className="w-4 h-4" /></button>
                                                <button className="p-3 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-xl transition-all"><Printer className="w-4 h-4" /></button>
                                                <button className="p-3 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-xl transition-all"><MessageSquare className="w-4 h-4" /></button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-center p-20 animate-in fade-in zoom-in-95 duration-700">
                                <div className="w-32 h-32 bg-indigo-50 text-indigo-200 rounded-[3rem] flex items-center justify-center mb-10 relative">
                                    <BookOpen className="w-16 h-16" />
                                    <div className="absolute -right-2 -bottom-2 w-12 h-12 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                                        <Sparkles className="w-6 h-6 text-indigo-600 animate-pulse" />
                                    </div>
                                </div>
                                <h3 className="text-3xl font-black text-gray-900 tracking-tight">Enterprise Knowledge Base</h3>
                                <p className="mt-4 text-gray-500 max-w-sm font-medium leading-relaxed">
                                    Efficiently search through guides, technical articles, and institutional knowledge to find exactly what you need.
                                </p>
                                <div className="mt-12 flex gap-4">
                                    <div className="px-6 py-3 bg-white border border-gray-100 rounded-2xl shadow-sm">
                                        <span className="block text-2xl font-black text-indigo-600">84+</span>
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Active Articles</span>
                                    </div>
                                    <div className="px-6 py-3 bg-white border border-gray-100 rounded-2xl shadow-sm">
                                        <span className="block text-2xl font-black text-indigo-600">12</span>
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Core Modules</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Hand TOC Sidebar */}
                    <AnimatePresence>
                        {toc.length > 0 && !isEditing && (
                            <motion.aside 
                                initial={{ x: 50, opacity: 0 }}
                                animate={{ x: 0, opacity: 1 }}
                                exit={{ x: 50, opacity: 0 }}
                                className="w-64 hidden xl:flex flex-col gap-8 pt-8"
                            >
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 px-2">
                                        <List className="w-4 h-4 text-indigo-600" />
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">In this article</span>
                                    </div>
                                    <nav className="space-y-1">
                                        {toc.map((item, idx) => (
                                            <button 
                                                key={idx}
                                                className={clsx(
                                                    "w-full text-left py-2 px-4 text-[13px] font-bold rounded-xl transition-all border border-transparent",
                                                    item.level === 1 ? "text-gray-900 pl-4" : "text-gray-500 pl-8",
                                                    "hover:bg-gray-50 hover:text-indigo-600"
                                                )}
                                            >
                                                {item.text}
                                            </button>
                                        ))}
                                    </nav>
                                </div>
                                
                                <div className="p-6 bg-gradient-to-br from-indigo-50 to-white rounded-3xl border border-indigo-100 relative overflow-hidden group">
                                    <HelpCircle className="w-10 h-10 text-indigo-100 absolute -right-2 -top-2" />
                                    <h5 className="text-xs font-black text-indigo-900 mb-2">Technical Specs</h5>
                                    <p className="text-[11px] text-indigo-700/70 font-bold leading-relaxed">View related system technical documentation for developers.</p>
                                    <button className="mt-4 text-[10px] font-black text-indigo-600 flex items-center gap-1 group-hover:gap-2 transition-all">
                                        Open Dev Portal <ArrowRight className="w-3 h-3" />
                                    </button>
                                </div>
                            </motion.aside>
                        )}
                    </AnimatePresence>
                </main>
            </div>

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar { width: 5px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #f3f4f6; border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #e5e7eb; }
                
                :global(.prose) { max-width: none !important; }
                :global(.prose blockquote p:first-of-type::before) { content: none; }
                :global(.prose blockquote p:last-of-type::after) { content: none; }
            `}</style>
        </div>
    );
}

import React from 'react';
