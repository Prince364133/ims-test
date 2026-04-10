'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
    ChevronLeft, 
    Send, 
    LifeBuoy, 
    AlertCircle, 
    CheckCircle2,
    Loader2
} from 'lucide-react';
import axios from '@/lib/api';

export default function NewTicketPage() {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [formData, setFormData] = useState({
        subject: '',
        description: '',
        category: 'technical',
        priority: 'medium'
    });
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await axios.post('/api/support/tickets', formData);
            setSuccess(true);
            setTimeout(() => {
                router.push('/dashboard/help-support');
            }, 3000);
        } catch (error) {
            console.error('Failed to create ticket', error);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="max-w-2xl mx-auto py-20 px-4 text-center">
                <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="w-10 h-10" />
                </div>
                <h1 className="text-3xl font-black text-gray-900 mb-4">Ticket Submitted!</h1>
                <p className="text-gray-500 mb-8 font-medium">
                    Our support team has received your ticket and will get back to you soon. <br />
                    Ticket Reference: #IMS-{Math.floor(Math.random() * 90000) + 10000}
                </p>
                <Link 
                    href="/dashboard/help-support"
                    className="inline-flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg"
                >
                    Return to Help Center
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto pb-20 px-4 pt-10">
            <Link 
                href="/dashboard/help-support"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-8 group"
            >
                <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                Back to Help Center
            </Link>

            <div className="flex items-center gap-4 mb-10">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-sm">
                    <LifeBuoy className="w-7 h-7" />
                </div>
                <div>
                    <h1 className="text-3xl font-black text-gray-900 leading-tight">Open a Support Ticket</h1>
                    <p className="text-gray-500 font-medium">Describe your issue and we&apos;ll help you solve it</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
                <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Subject</label>
                    <input 
                        type="text" 
                        required
                        placeholder="Brief summary of the issue"
                        className="w-full px-5 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all"
                        value={formData.subject}
                        onChange={e => setFormData({ ...formData, subject: e.target.value })}
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Category</label>
                        <select 
                            className="w-full px-5 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium appearance-none"
                            value={formData.category}
                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                        >
                            <option value="technical">Technical Issue</option>
                            <option value="billing">Billing & Subscription</option>
                            <option value="feature_request">Feature Request</option>
                            <option value="account">Account Access</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Priority</label>
                        <select 
                            className="w-full px-5 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium appearance-none"
                            value={formData.priority}
                            onChange={e => setFormData({ ...formData, priority: e.target.value })}
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical (Blocker)</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Description</label>
                    <textarea 
                        required
                        rows={6}
                        placeholder="Please provide as much detail as possible. Steps to reproduce, observed behavior, etc."
                        className="w-full px-5 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all"
                        value={formData.description}
                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                    />
                </div>

                <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-2xl border border-blue-100 text-blue-800 text-xs">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <p className="leading-relaxed">
                        Our standard response time is within 4-8 business hours. For <strong>Critical</strong> priority tickets, we aim to respond within 1 hour during business operations.
                    </p>
                </div>

                <div className="pt-4 flex justify-end">
                    <button 
                        type="submit"
                        disabled={loading}
                        className="flex items-center gap-2 px-10 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                        Submit Ticket
                    </button>
                </div>
            </form>
        </div>
    );
}
