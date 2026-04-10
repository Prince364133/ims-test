'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    ChevronLeft, 
    Ticket, 
    Plus, 
    Clock, 
    CheckCircle2, 
    AlertCircle, 
    Trash2, 
    Edit2,
    X,
    Loader2
} from 'lucide-react';
import axios from '@/lib/api';

interface SupportTicket {
    _id: string;
    subject: string;
    description: string;
    status: 'open' | 'in_progress' | 'waiting_on_customer' | 'resolved' | 'closed';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    category: string;
    createdAt: string;
}

export default function TicketsPage() {
    const [tickets, setTickets] = useState<SupportTicket[]>([]);
    const [loading, setLoading] = useState(true);

    // Edit Modal State
    const [editingTicket, setEditingTicket] = useState<SupportTicket | null>(null);
    const [editSubject, setEditSubject] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editLoading, setEditLoading] = useState(false);

    useEffect(() => {
        fetchTickets();
    }, []);

    const fetchTickets = async () => {
        // Enforce the correct mount path for api routing correctly
        try {
            const res = await axios.get('/api/support/tickets');
            setTickets(res.data.tickets || []);
        } catch (error) {
            console.error('Failed to fetch tickets:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this ticket?')) return;
        try {
            await axios.delete(`/api/support/tickets/${id}`);
            setTickets(tickets.filter(t => t._id !== id));
        } catch (error) {
            console.error('Failed to delete ticket:', error);
            alert('Failed to delete ticket');
        }
    };

    const handleEditSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTicket) return;
        if (!editSubject.trim() || !editDescription.trim()) return;

        setEditLoading(true);
        try {
            const res = await axios.put(`/api/support/tickets/${editingTicket._id}`, {
                subject: editSubject,
                description: editDescription
            });
            setTickets(tickets.map(t => t._id === editingTicket._id ? res.data.ticket : t));
            setEditingTicket(null);
        } catch (error) {
            console.error('Failed to edit ticket:', error);
            alert('Failed to save changes');
        } finally {
            setEditLoading(false);
        }
    };

    const openEditModal = (ticket: SupportTicket) => {
        setEditingTicket(ticket);
        setEditSubject(ticket.subject);
        setEditDescription(ticket.description);
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'open': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'in_progress': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'waiting_on_customer': return 'bg-orange-100 text-orange-700 border-orange-200';
            case 'resolved':
            case 'closed': return 'bg-gray-100 text-gray-700 border-gray-200';
            default: return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    return (
        <div className="max-w-6xl mx-auto pb-20 px-4 pt-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                    <Link 
                        href="/dashboard/help-support"
                        className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-4 group"
                    >
                        <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                        Back to Help Center
                    </Link>
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-inner">
                            <Ticket className="w-7 h-7" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-gray-900 leading-tight">My Tickets</h1>
                            <p className="text-gray-500 font-medium mt-1">Track and manage your support requests.</p>
                        </div>
                    </div>
                </div>

                <Link 
                    href="/dashboard/help-support/tickets/new"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20 active:scale-95"
                >
                    <Plus className="w-5 h-5" />
                    Open New Ticket
                </Link>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                </div>
            ) : tickets.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
                    <Ticket className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No tickets found</h3>
                    <p className="text-gray-500">You haven&apos;t raised any support tickets yet.</p>
                </div>
            ) : (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="divide-y divide-gray-100">
                        {tickets.map(ticket => (
                            <div key={ticket._id} className="p-6 hover:bg-gray-50/50 transition-colors group">
                                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center flex-wrap gap-3 mb-2">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(ticket.status)} uppercase tracking-wider`}>
                                                {ticket.status.replace(/_/g, ' ')}
                                            </span>
                                            <span className="text-xs font-bold px-2 py-1 bg-gray-100 text-gray-600 rounded-md uppercase tracking-wider">
                                                {ticket.priority} Priority
                                            </span>
                                            <span className="text-sm text-gray-400 font-medium flex items-center gap-1">
                                                <Clock className="w-4 h-4" />
                                                {new Date(ticket.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <h3 className="text-lg font-bold text-gray-900 mb-2">{ticket.subject}</h3>
                                        <p className="text-gray-600 text-sm line-clamp-2">{ticket.description}</p>
                                    </div>
                                    <div className="flex items-center gap-2 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button 
                                            onClick={() => openEditModal(ticket)}
                                            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                                            title="Edit Ticket"
                                        >
                                            <Edit2 className="w-5 h-5" />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(ticket._id)}
                                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                            title="Delete Ticket"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editingTicket && (
                <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <h3 className="font-black text-gray-900 text-lg">Edit Ticket Request</h3>
                            <button 
                                onClick={() => setEditingTicket(null)}
                                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleEditSave} className="p-6 space-y-5">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Subject</label>
                                <input 
                                    autoFocus
                                    type="text" 
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-gray-900 outline-none"
                                    value={editSubject}
                                    onChange={(e) => setEditSubject(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Description</label>
                                <textarea 
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all min-h-[150px] font-medium text-gray-900 outline-none resize-y"
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setEditingTicket(null)}
                                    className="px-5 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={editLoading || !editSubject.trim() || !editDescription.trim()}
                                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-black rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2"
                                >
                                    {editLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
