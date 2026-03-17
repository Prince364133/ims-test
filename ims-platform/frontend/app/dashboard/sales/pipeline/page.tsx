'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
    Plus, Search, Filter, MoreVertical,
    MessageSquare, Phone, Mail, Clock,
    ChevronRight, DollarSign, User,
    KanbanSquare, List, TrendingUp, Activity, Star
} from 'lucide-react';
import clsx from 'clsx';

const COLUMNS = [
    { id: 'new', title: 'New Leads', color: 'bg-blue-500' },
    { id: 'qualified', title: 'Qualified', color: 'bg-indigo-500' },
    { id: 'proposal', title: 'Proposal', color: 'bg-amber-500' },
    { id: 'negotiation', title: 'Negotiation', color: 'bg-purple-500' },
    { id: 'won', title: 'Closed Won', color: 'bg-green-500' }
];

interface Lead {
    _id: string;
    name: string;
    contact: string;
    value: number;
    status: string;
    priority: 'high' | 'medium' | 'low';
    lastActivity: string;
}

export default function PipelinePage() {
    const [leads, setLeads] = useState<Lead[]>([]);
    const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
    const [activeModal, setActiveModal] = useState<string | null>(null);

    const getLeadsByStatus = (status: string) => leads.filter(l => l.status === status);

    const handleDragStart = (id: string) => {
        setDraggedLeadId(id);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent, status: string) => {
        e.preventDefault();

        if (draggedLeadId) {
            setLeads(currentLeads =>
                currentLeads.map(lead =>
                    lead._id === draggedLeadId ? { ...lead, status } : lead
                )
            );
            setDraggedLeadId(null);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Sales Pipeline</h1>
                    <p className="text-gray-500 text-sm">Manage your sales opportunities and track deal progress.</p>
                </div>
            </div>

            {/* Pipeline Stats */}
            < div className="grid grid-cols-1 md:grid-cols-4 gap-4" >
                {
                    [
                        { label: 'Total Value', value: `$${leads.reduce((sum, lead) => sum + lead.value, 0).toLocaleString()}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
                        { label: 'Total Deals', value: leads.length, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50' },
                        { label: 'Avg. Deal Size', value: `$${leads.length > 0 ? Math.round(leads.reduce((sum, lead) => sum + lead.value, 0) / leads.length).toLocaleString() : '0'}`, icon: Activity, color: 'text-purple-600', bg: 'bg-purple-50' },
                        { label: 'Win Rate', value: `${leads.length > 0 ? Math.round((leads.filter(l => l.status === 'won').length / leads.length) * 100) : 0}%`, icon: Star, color: 'text-amber-600', bg: 'bg-amber-50' },
                    ].map((stat, i) => (
                        <div key={i} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
                            <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center", stat.bg)}>
                                <stat.icon className={clsx("w-5 h-5", stat.color)} />
                            </div>
                            <div className="min-w-0 pr-2">
                                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider truncate">{stat.label}</p>
                                <p className="text-xl font-bold text-gray-900 truncate">{stat.value}</p>
                            </div>
                        </div>
                    ))
                }
            </div >

            {/* Search & Filter */}
            < div className="flex items-center gap-4" >
                <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Search leads, companies or contacts..."
                        className="w-full pl-10 pr-4 py-2 bg-white border-transparent focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 rounded-xl text-sm transition-all"
                    />
                </div>
            </div >

            {/* Kanban Board */}
            < div className="flex gap-6 overflow-x-auto pb-6 scrollbar-hide min-h-[600px]" >
                {
                    COLUMNS.map(col => (
                        <div key={col.id} className="flex-shrink-0 w-80 flex flex-col gap-4">
                            <div className="flex items-center justify-between px-2">
                                <div className="flex items-center gap-2">
                                    <div className={clsx("w-2 h-2 rounded-full", col.color)} />
                                    <h3 className="font-bold text-gray-700">{col.title}</h3>
                                    <span className="text-xs font-bold text-gray-400">
                                        {getLeadsByStatus(col.id).length}
                                    </span>
                                </div>
                                <button
                                    onClick={() => setActiveModal(`Create New Lead in ${col.title}`)}
                                    className="text-gray-400 hover:text-gray-600 p-1"
                                    title="Add Lead"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            <div
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, col.id)}
                                className="flex-1 bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-200 p-3 space-y-3"
                            >
                                {getLeadsByStatus(col.id).map(lead => (
                                    <div
                                        key={lead._id}
                                        draggable
                                        onDragStart={() => handleDragStart(lead._id)}
                                        onDragEnd={() => setDraggedLeadId(null)}
                                        className="cursor-grab active:cursor-grabbing group"
                                    >
                                        <motion.div
                                            layoutId={lead._id}
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            whileHover={{ y: -4, boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)' }}
                                            className={clsx(
                                                "bg-white p-4 rounded-xl shadow-sm border transition-all",
                                                draggedLeadId === lead._id ? "border-indigo-500 opacity-50 shadow-lg" : "border-gray-200"
                                            )}
                                        >
                                            <div className="flex items-start justify-between mb-3">
                                                <div>
                                                    <h4 className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors uppercase text-xs tracking-tight">{lead.name}</h4>
                                                    <p className="text-[10px] text-gray-500 font-medium flex items-center gap-1 mt-0.5">
                                                        <User className="w-3 h-3" />
                                                        {lead.contact}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => setActiveModal(`Options for ${lead.name}`)}
                                                    className="text-gray-300 hover:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    title="More Options"
                                                >
                                                    <MoreVertical className="w-4 h-4" />
                                                </button>
                                            </div>

                                            <div className="flex items-center justify-between mt-3">
                                                <div className="flex items-center gap-1 text-indigo-700 font-bold">
                                                    <span className="text-sm">$ {lead.value.toLocaleString()}</span>
                                                </div>
                                                <div className="flex items-center">
                                                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600 shadow-sm border border-white">
                                                        {lead.contact[0].toUpperCase()}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between mt-3 text-[10px]">
                                                <div className="flex items-center gap-3 text-gray-400">
                                                    <span className="flex items-center gap-1">
                                                        <MessageSquare className="w-3 h-3" />
                                                        2
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Clock className="w-3 h-3" />
                                                        {lead.lastActivity}
                                                    </span>
                                                </div>
                                                {lead.priority === 'high' && (
                                                    <span className="bg-red-50 text-red-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tighter">High</span>
                                                )}
                                                {lead.priority === 'medium' && (
                                                    <span className="bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tighter">Medium</span>
                                                )}
                                                {lead.priority === 'low' && (
                                                    <span className="bg-green-50 text-green-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tighter">Low</span>
                                                )}
                                            </div>
                                        </motion.div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                }
            </div >

            {/* Modal Overlay */}
            {activeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-sm border border-gray-100">
                        <h3 className="text-lg font-bold text-gray-900 mb-2">{activeModal}</h3>
                        <p className="text-gray-500 text-sm mb-6">This feature is currently under development or awaiting API integration.</p>
                        <div className="flex justify-end">
                            <button
                                onClick={() => setActiveModal(null)}
                                className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-medium text-sm shadow-md shadow-indigo-100 transition-all"
                            >
                                Close Modal
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
