'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/api';
import {
    Search, Command, X, TrendingUp, FolderKanban,
    CheckSquare, Users, PieChart, Target, FileText,
    ChevronRight, Loader2, Sparkles, Building2
} from 'lucide-react';
import { useSettings } from '../lib/settings-context';
import clsx from 'clsx';

interface SearchResult {
    _id: string;
    name?: string;
    title?: string;
    company?: string;
    email?: string;
    status?: string;
    invoiceNumber?: string;
    totalAmount?: number;
    role?: string;
    stage?: string;
}

interface GroupedResults {
    leads: SearchResult[];
    opportunities: SearchResult[];
    projects: SearchResult[];
    tasks: SearchResult[];
    clients: SearchResult[];
    invoices: SearchResult[];
    users: SearchResult[];
}

export default function GlobalSearch() {
    const { platform } = useSettings();
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<GroupedResults | null>(null);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);
    const resultsRef = useRef<HTMLDivElement>(null);

    // Keyboard shortcut to open (Ctrl+K or Cmd+K)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                setIsOpen(true);
            }
            if (e.key === 'Escape') {
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Focus input on open
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 100);
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
            setQuery('');
            setResults(null);
        }
    }, [isOpen]);

    // Handle search
    useEffect(() => {
        if (query.length < 2) {
            setResults(null);
            return;
        }

        const delayDebounceFn = setTimeout(async () => {
            setLoading(true);
            try {
                const { data } = await api.get(`/api/search?q=${query}`);
                setResults(data);
                setSelectedIndex(0);
            } catch (error) {
                console.error('Search failed:', error);
            } finally {
                setLoading(false);
            }
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [query]);

    // Get flat list of matches for keyboard navigation
    const getFlattenedResults = useCallback(() => {
        if (!results) return [];
        const flat: { id: string; type: string; label: string; sublabel?: string; href: string }[] = [];

        results.projects.forEach(p => flat.push({ id: p._id, type: 'Project', label: p.name!, sublabel: p.status, href: `/dashboard/projects` }));
        results.tasks.forEach(t => flat.push({ id: t._id, type: 'Task', label: t.title!, sublabel: t.status, href: `/dashboard/tasks` }));
        results.leads.forEach(l => flat.push({ id: l._id, type: 'Lead', label: l.name!, sublabel: l.company, href: `/dashboard/sales/leads` }));
        results.opportunities.forEach(o => flat.push({ id: o._id, type: 'Opportunity', label: o.title!, sublabel: o.stage, href: `/dashboard/sales/opportunities` }));
        results.clients.forEach(c => flat.push({ id: c._id, type: 'Client', label: c.name!, sublabel: c.company, href: `/dashboard/clients` }));
        results.invoices.forEach(i => flat.push({ id: i._id, type: 'Invoice', label: i.invoiceNumber!, sublabel: `$${i.totalAmount}`, href: `/dashboard/invoices` }));
        results.users.forEach(u => flat.push({ id: u._id, type: 'Member', label: u.name!, sublabel: u.role, href: `/dashboard/employees` }));

        return flat;
    }, [results]);

    const flatResults = getFlattenedResults();

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!isOpen || flatResults.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => (prev + 1) % flatResults.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => (prev - 1 + flatResults.length) % flatResults.length);
        } else if (e.key === 'Enter') {
            const selected = flatResults[selectedIndex];
            if (selected) {
                router.push(selected.href);
                setIsOpen(false);
            }
        }
    };

    // Auto-scroll to selected item
    useEffect(() => {
        if (resultsRef.current && selectedIndex >= 0) {
            const selectedElement = resultsRef.current.children[selectedIndex] as HTMLElement;
            if (selectedElement) {
                selectedElement.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [selectedIndex]);

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                aria-label="Open search"
                title="Search (Ctrl+K)"
                className="flex items-center gap-3 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-white hover:shadow-sm transition-all group w-64"
            >
                <Search className="w-4 h-4 text-gray-400 group-hover:text-indigo-500 transition-colors" aria-hidden="true" />
                <span className="text-sm font-medium flex-1 text-left">Quick Search...</span>
                <div className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-200/50 rounded text-[10px] font-bold text-gray-500" aria-hidden="true">
                    <Command className="w-2.5 h-2.5" />
                    <span>K</span>
                </div>
            </button>
        );
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4 sm:px-0" role="dialog" aria-modal="true" aria-labelledby="search-modal-title">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity"
                onClick={() => setIsOpen(false)}
                aria-hidden="true"
            />

            {/* Modal */}
            <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-white/20 animate-in fade-in zoom-in duration-200">
                <h2 id="search-modal-title" className="sr-only">Global Search</h2>
                <div className="flex items-center px-6 py-5 border-b border-gray-100 bg-gray-50/50">
                    <Search className={clsx(
                        "w-5 h-5 transition-colors duration-300",
                        loading ? "text-indigo-400" : "text-gray-400"
                    )} aria-hidden="true" />
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Search for anything... (projects, tasks, leads, etc.)"
                        aria-label="Search term"
                        className="flex-1 bg-transparent border-none focus:ring-0 text-gray-900 text-base ml-4 placeholder:text-gray-400 font-medium"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                    />
                    {loading ? (
                        <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" aria-hidden="true" />
                    ) : (
                        <button
                            onClick={() => setIsOpen(false)}
                            aria-label="Close search"
                            className="p-1 hover:bg-gray-200 text-gray-400 rounded-lg transition-colors"
                        >
                            <X className="w-5 h-5" aria-hidden="true" />
                        </button>
                    )}
                </div>

                <div
                    className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2"
                    ref={resultsRef}
                >
                    {!query && (
                        <div className="p-8 text-center space-y-3">
                            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto text-indigo-500">
                                <Sparkles className="w-8 h-8" aria-hidden="true" />
                            </div>
                            <div>
                                <h3 className="text-gray-900 font-bold">Try searching for...</h3>
                                <p className="text-gray-500 text-sm font-medium">Keywords like &quot;development&quot;, &quot;lead&quot;, or &quot;invoice&quot;</p>
                            </div>
                            <div className="flex flex-wrap justify-center gap-2 pt-4">
                                {['Leads', 'Projects', 'Tasks', 'Finance', 'Clients'].map(tag => (
                                    <span key={tag} className="px-3 py-1 bg-gray-100 rounded-full text-[11px] font-bold text-gray-500 uppercase tracking-tight">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {query.length > 0 && query.length < 2 && (
                        <div className="p-8 text-center text-gray-400 text-sm font-medium">
                            Type at least 2 characters...
                        </div>
                    )}

                    {query.length >= 2 && flatResults.length === 0 && !loading && (
                        <div className="p-8 text-center text-gray-400 text-sm font-medium">
                            No results found for &quot;{query}&quot;
                        </div>
                    )}

                    {flatResults.length > 0 && (
                        <div className="space-y-1" role="listbox" aria-label="Search results">
                            {flatResults.map((item, index) => {
                                const isSelected = index === selectedIndex;
                                return (
                                    <div
                                        key={`${item.type}-${item.id}`}
                                        role="option"
                                        aria-selected={isSelected}
                                        className={clsx(
                                            "flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all border border-transparent",
                                            isSelected ? "bg-indigo-600 shadow-lg shadow-indigo-100 text-white translate-x-1" : "hover:bg-gray-50 text-gray-900"
                                        )}
                                        onClick={() => {
                                            router.push(item.href);
                                            setIsOpen(false);
                                        }}
                                        onMouseEnter={() => setSelectedIndex(index)}
                                    >
                                        <div className={clsx(
                                            "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors",
                                            isSelected ? "bg-indigo-500" : "bg-gray-100 text-gray-500"
                                        )}>
                                            {item.type === 'Project' && <FolderKanban className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Task' && <CheckSquare className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Lead' && <Magnet className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Opportunity' && <Target className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Client' && <Building2 className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Invoice' && <FileText className="w-5 h-5" aria-hidden="true" />}
                                            {item.type === 'Member' && <Users className="w-5 h-5" aria-hidden="true" />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className={clsx(
                                                    "text-[9px] font-black uppercase tracking-tighter px-1.5 py-0.5 rounded",
                                                    isSelected ? "bg-indigo-400 text-white" : "bg-gray-200 text-gray-500"
                                                )}>
                                                    {item.type}
                                                </span>
                                            </div>
                                            <h4 className="font-bold text-sm truncate mt-0.5">{item.label}</h4>
                                            {item.sublabel && (
                                                <p className={clsx(
                                                    "text-[10px] font-medium truncate",
                                                    isSelected ? "text-indigo-100" : "text-gray-400"
                                                )}>{item.sublabel}</p>
                                            )}
                                        </div>
                                        {isSelected && (
                                            <div className="flex items-center gap-1.5 px-2 py-1 bg-indigo-500 rounded-lg text-[10px] font-bold" aria-hidden="true">
                                                <span>Enter</span>
                                                <ChevronRight className="w-3 h-3" />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5">
                            <div className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-500 shadow-sm">ESC</div>
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Close</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <div className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-500 shadow-sm">↑↓</div>
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Navigate</span>
                        </div>
                    </div>
                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-tight flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-indigo-400" aria-hidden="true" />
                        <span>Powered by {platform?.platformName || 'System'} Search</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Icon fallbacks
function Magnet(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15" />
            <path d="m5 8 4 4" />
            <path d="m12 15 4 4" />
        </svg>
    )
}
