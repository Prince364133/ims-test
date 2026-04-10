'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
    User, Building2, Mail, Phone, Calendar,
    ArrowLeft, ExternalLink, Briefcase, Activity,
    MessageSquare, Tag, TrendingUp, AlertCircle, Clock
} from 'lucide-react';
import api from '../../../../../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';

export default function ContactDetailPage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const [contact, setContact] = useState<any>(null);
    const [opportunities, setOpportunities] = useState<any[]>([]);
    const [activities, setActivities] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchContactData = async () => {
            try {
                const res = await api.get(`/api/sales/contacts/${params.id}`);
                setContact(res.data.contact);
                setOpportunities(res.data.opportunities || []);
                setActivities(res.data.activities || []);
            } catch (error: any) {
                toast.error(error.response?.data?.error || 'Failed to load contact');
                router.push('/dashboard/sales'); // Fallback route
            } finally {
                setLoading(false);
            }
        };
        fetchContactData();
    }, [params.id, router]);

    if (loading) {
        return (
            <div className="flex justify-center items-center h-[calc(100vh-120px)]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    if (!contact) return null;

    const account = contact.accountId || {};
    const riskStatus = account.healthStatus || 'Healthy';
    const clv = account.clv || 0;

    return (
        <div className="space-y-6 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 rounded-xl bg-white border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold text-gray-900">{contact.name}</h1>
                            <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full border border-indigo-100">
                                Contact Profile
                            </span>
                        </div>
                        <p className="text-gray-500 flex items-center gap-2 mt-1">
                            <Building2 className="w-4 h-4" /> {account.companyName || 'No Company Linked'}
                            {contact.position && <span className="text-gray-400">• {contact.position}</span>}
                        </p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button className="btn bg-white border border-gray-200 text-gray-700 hover:bg-gray-50">
                        <Mail className="w-4 h-4 mr-2 inline" /> Email Contact
                    </button>
                    <button className="btn btn-primary bg-indigo-600 text-white rounded-xl shadow-lg border-2 border-transparent px-4 py-2 text-sm font-semibold hover:bg-indigo-700 transition-colors">
                        <MessageSquare className="w-4 h-4 mr-2 inline" /> Log Activity
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Contact Info */}
                <div className="space-y-6">
                    {/* Contact Card */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-3xl font-bold mb-4">
                            {contact.name.charAt(0)}
                        </div>
                        <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <User className="w-5 h-5 text-indigo-500" /> About
                        </h2>

                        <div className="space-y-4">
                            <div className="flex items-start gap-3">
                                <Mail className="w-5 h-5 text-gray-400 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-gray-900">{contact.email}</p>
                                    <p className="text-xs text-gray-500">Primary Email</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-gray-900">{contact.phone || 'N/A'}</p>
                                    <p className="text-xs text-gray-500">Phone Number</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Building2 className="w-5 h-5 text-gray-400 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-gray-900">{account.industry || 'Unknown Industry'}</p>
                                    <p className="text-xs text-gray-500">Industry</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Calendar className="w-5 h-5 text-gray-400 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-gray-900">
                                        {contact.lastContacted ? format(parseISO(contact.lastContacted), 'MMM do yyyy') : 'Never'}
                                    </p>
                                    <p className="text-xs text-gray-500">Last Contacted</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Account Health (if applicable) */}
                    <div className="bg-gradient-to-br from-indigo-50 to-white rounded-2xl border border-indigo-100 p-6 shadow-sm">
                        <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wider">Account Data</h3>

                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between items-end mb-1">
                                    <span className="text-sm text-gray-500">Customer LTV</span>
                                    <span className="text-lg font-bold text-gray-900">${clv.toLocaleString()}</span>
                                </div>
                            </div>
                            <div className="pt-4 border-t border-indigo-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-gray-500">Health Status</span>
                                    <span className={clsx(
                                        "px-2.5 py-1 text-xs font-semibold rounded-full",
                                        riskStatus === 'Healthy' ? "bg-emerald-100 text-emerald-700" :
                                            riskStatus === 'At Risk' ? "bg-amber-100 text-amber-700" :
                                                "bg-red-100 text-red-700"
                                    )}>
                                        {riskStatus}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Opps & Activities */}
                <div className="lg:col-span-2 space-y-6">

                    {/* Opportunities */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Briefcase className="w-5 h-5 text-indigo-500" /> Related Opportunities
                            </h2>
                            <button className="text-sm text-indigo-600 font-medium hover:text-indigo-700">View All</button>
                        </div>

                        {opportunities.length === 0 ? (
                            <div className="text-center py-6 text-gray-500 border border-dashed border-gray-200 bg-gray-50 rounded-xl">
                                No active opportunities linked to this account.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {opportunities.map((opp, idx) => (
                                    <div key={idx} className="flex items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-indigo-100 transition-colors group cursor-pointer bg-white">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center">
                                                <TrendingUp className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                                                    {opp.title}
                                                </p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-xs text-gray-500 flex items-center gap-1">
                                                        <Tag className="w-3 h-3" /> {opp.stage}
                                                    </span>
                                                    <span className="text-gray-300">•</span>
                                                    <span className="text-xs text-gray-500 flex items-center gap-1">
                                                        <div className="text-sm font-medium text-gray-900">{format(parseISO(opp.expectedCloseDate), 'MMM d, yyyy')}</div>
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-gray-900">${(opp.value || 0).toLocaleString()}</p>
                                            <p className="text-xs text-emerald-600 font-medium">{opp.probability || 0}% Win Rate</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Activities Timeline */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Activity className="w-5 h-5 text-indigo-500" /> Recent Activity
                            </h2>
                        </div>

                        {activities.length === 0 ? (
                            <div className="text-center py-6 text-gray-500 border border-dashed border-gray-200 bg-gray-50 rounded-xl">
                                No recent activity logged.
                            </div>
                        ) : (
                            <div className="relative pl-6 border-l-2 border-indigo-50 space-y-8 ml-3">
                                {activities.map((act, idx) => (
                                    <div key={idx} className="relative">
                                        <div className="absolute -left-[32px] top-1 w-4 h-4 rounded-full bg-white border-2 border-indigo-500 shadow-sm" />
                                        <div className="flex justify-between items-start mb-1">
                                            <p className="font-semibold text-gray-900 text-sm">
                                                {act.type}
                                                <span className="text-gray-500 font-normal ml-2">by {act.owner?.name || 'Unknown'}</span>
                                            </p>
                                            <span className="text-xs text-gray-400">{formatDistanceToNow(parseISO(act.timestamp), { addSuffix: true })}</span>
                                        </div>
                                        {act.notes && (
                                            <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-xl mt-2 border border-gray-100">
                                                {act.notes}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
