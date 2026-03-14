'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../../lib/auth-context';
import api from '../../../../lib/api';
import {
    PieChart, Plus, Search, MoreHorizontal, Calendar,
    ArrowUpCircle, AlertCircle, DollarSign, GripVertical,
    Loader2, ExternalLink, Trash2, Eye
} from 'lucide-react';
import Skeleton from '../../../../components/Skeleton';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ConfirmModal from '../../../../components/ConfirmModal';
import ContextActions from '../../../../components/dashboard/ContextActions';

const STAGES = ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'ClosedWon', 'ClosedLost'];
const STAGE_LABELS: Record<string, string> = {
    'Lead': 'New Leads',
    'Qualified': 'Qualified',
    'Proposal': 'Proposal',
    'Negotiation': 'Negotiating',
    'ClosedWon': 'Won',
    'ClosedLost': 'Lost'
};

const STAGE_COLORS: Record<string, string> = {
    'Lead': 'bg-gray-100 text-gray-800 border-gray-200',
    'Qualified': 'bg-blue-50 text-blue-700 border-blue-200',
    'Proposal': 'bg-purple-50 text-purple-700 border-purple-200',
    'Negotiation': 'bg-orange-50 text-orange-700 border-orange-200',
    'ClosedWon': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'ClosedLost': 'bg-red-50 text-red-700 border-red-200'
};

export default function OpportunitiesKanbanPage() {
    const { user } = useAuth();
    const [opportunities, setOpportunities] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [convertingId, setConvertingId] = useState<string | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState<any>(null);
    const [deleting, setDeleting] = useState(false);
    const router = useRouter();

    const handleDeleteOpportunity = async () => {
        if (!showDeleteConfirm) return;
        setDeleting(true);
        try {
            await api.delete(`/api/sales/opportunities/${showDeleteConfirm._id}`);
            toast.success('Opportunity deleted');
            setOpportunities(prev => prev.filter(o => o._id !== showDeleteConfirm._id));
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to delete opportunity');
        } finally {
            setDeleting(false);
            setShowDeleteConfirm(null);
        }
    };

    const handleConvertToProject = async (id: string) => {
        setConvertingId(id);
        try {
            const { data } = await api.post(`/api/sales/opportunities/${id}/convert`);
            toast.success(data.message || 'Project created successfully!');
            // Refresh list or redirect
            setOpportunities(prev => prev.map(o => o._id === id ? data.opportunity : o));
            if (confirm('Project created. Would you like to view it now?')) {
                router.push(`/dashboard/projects/${data.project._id}`);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to convert to project');
        } finally {
            setConvertingId(null);
        }
    };

    useEffect(() => {
        api.get('/api/sales/opportunities')
            .then(({ data }) => setOpportunities(data.opportunities || data))
            .catch(() => setError('Failed to load opportunities'))
            .finally(() => setLoading(false));
    }, []);

    const filteredOpps = opportunities.filter(o => o.title.toLowerCase().includes(searchTerm.toLowerCase()));

    // Group by stage
    const grouped = STAGES.reduce((acc, stage) => {
        acc[stage] = filteredOpps.filter(o => o.stage === stage)
            // Sort by priorityScore (highest first), then by value
            .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0) || (b.value || 0) - (a.value || 0));
        return acc;
    }, {} as Record<string, any[]>);

    return (
        <div className="h-[calc(100vh-140px)] flex flex-col">
            <div className="page-header flex justify-between items-start shrink-0">
                <div>
                    <h1 className="page-title text-indigo-900 flex items-center gap-2">
                        <PieChart className="w-6 h-6 text-indigo-600" />
                        Deal Pipeline
                    </h1>
                    <p className="page-subtitle mt-1">Manage sales opportunities via Kanban board prioritized by algorithm.</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative w-64">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search deals..."
                            className="input pl-10 w-full"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button className="btn-primary flex items-center gap-2">
                        <Plus className="w-4 h-4" />
                        New Deal
                    </button>
                </div>
            </div>

            {error && (
                <div className="text-red-600 bg-red-50 p-4 rounded-xl mb-6 shrink-0">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex gap-4 overflow-x-auto pb-4 h-full">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="min-w-[300px] w-[300px] bg-gray-50/50 border border-gray-100 rounded-2xl flex flex-col h-full border-dashed p-4 gap-4">
                            <Skeleton variant="text" height={24} width="120px" />
                            <Skeleton variant="rectangular" height={100} className="rounded-xl w-full" />
                            <Skeleton variant="rectangular" height={100} className="rounded-xl w-full" />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex gap-4 overflow-x-auto pb-4 h-full hidden-scrollbar items-start">
                    {STAGES.map(stage => (
                        <div key={stage} className="min-w-[320px] w-[320px] flex flex-col max-h-full">
                            <div className="flex items-center justify-between mb-3 px-1">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-semibold text-gray-900">{STAGE_LABELS[stage]}</h3>
                                    <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2 py-0.5 rounded-full">
                                        {grouped[stage].length}
                                    </span>
                                </div>
                                <div className="text-xs font-semibold text-gray-400">
                                    ${grouped[stage].reduce((sum, o) => sum + (o.value || 0), 0).toLocaleString()}
                                </div>
                            </div>

                            <div className="flex flex-col gap-3 overflow-y-auto hidden-scrollbar pb-10 flex-1">
                                {grouped[stage].map(opp => (
                                    <div key={opp._id} className={clsx(
                                        "bg-white rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow cursor-grab relative group",
                                        STAGE_COLORS[stage].split(' ')[2] // Extracts border class
                                    )}>
                                        <div className={clsx("absolute top-0 left-0 w-1 h-full rounded-l-xl opacity-50", STAGE_COLORS[stage].split(' ')[0])} />

                                        <div className="flex justify-between items-start mb-2">
                                            <h4 className="font-semibold text-gray-900 leading-tight pr-6">{opp.title}</h4>
                                            <div className="absolute right-2 top-2">
                                                <ContextActions
                                                    actions={[
                                                        {
                                                            label: 'Edit',
                                                            icon: MoreHorizontal,
                                                            onClick: () => toast.error('Edit modal not implemented yet'),
                                                            variant: 'primary'
                                                        },
                                                        ...(stage === 'ClosedWon' && !opp.projectId ? [{
                                                            label: 'Convert',
                                                            icon: Plus,
                                                            onClick: () => handleConvertToProject(opp._id)
                                                        }] : []),
                                                        {
                                                            label: 'Delete',
                                                            icon: Trash2,
                                                            onClick: () => setShowDeleteConfirm(opp),
                                                            variant: 'danger' as const
                                                        }
                                                    ]}
                                                />
                                            </div>
                                        </div>

                                        <div className="text-xs text-gray-500 mb-3">{opp.accountId?.name || 'Unknown Account'}</div>

                                        <div className="flex items-center justify-between text-sm mt-auto border-t border-gray-50 pt-3">
                                            <div className="font-bold text-gray-900 flex items-center gap-1">
                                                <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                                                {opp.value.toLocaleString()}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {opp.priorityScore >= 80 && (
                                                    <div className="flex items-center gap-1 text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider tooltip" data-tip="High Priority">
                                                        <ArrowUpCircle className="w-3 h-3" />
                                                        P1
                                                    </div>
                                                )}
                                                {opp.riskStatus === 'Stagnant' && (
                                                    <div className="flex items-center gap-1 text-yellow-700 bg-yellow-100 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider tooltip" data-tip="Stalled > 14 Days">
                                                        <AlertCircle className="w-3 h-3" />
                                                        Stalled
                                                    </div>
                                                )}
                                                {opp.riskStatus === 'Severely Stagnant' && (
                                                    <div className="flex items-center gap-1 text-red-700 bg-red-100 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider tooltip" data-tip="At Risk > 30 Days">
                                                        <AlertCircle className="w-3 h-3" />
                                                        At Risk
                                                    </div>
                                                )}
                                                {opp.nextStep && (
                                                    <AlertCircle className="w-4 h-4 text-amber-500 tooltip" data-tip={`Next Step: ${opp.nextStep}`} />
                                                )}
                                                {opp.owner && (
                                                    <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold tooltip" data-tip={opp.owner.name}>
                                                        {opp.owner.name.charAt(0)}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {stage === 'ClosedWon' && !opp.projectId && (
                                            <button
                                                onClick={() => handleConvertToProject(opp._id)}
                                                disabled={convertingId === opp._id}
                                                className="mt-3 w-full btn-primary py-1.5 text-xs flex items-center justify-center gap-2"
                                            >
                                                {convertingId === opp._id ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : (
                                                    <Plus className="w-3 h-3" />
                                                )}
                                                Convert to Project
                                            </button>
                                        )}

                                        {opp.projectId && (
                                            <Link
                                                href={`/dashboard/projects/${opp.projectId}`}
                                                className="mt-3 w-full border border-indigo-100 bg-indigo-50/50 text-indigo-700 py-1.5 text-xs rounded-lg flex items-center justify-center gap-2 hover:bg-indigo-100 transition-colors"
                                            >
                                                <ExternalLink className="w-3 h-3" />
                                                View Linked Project
                                            </Link>
                                        )}
                                    </div>
                                ))}

                                {grouped[stage].length === 0 && (
                                    <div className="h-24 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/50 flex items-center justify-center text-gray-400 text-sm italic">
                                        Drop to {STAGE_LABELS[stage]}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            <ConfirmModal
                isOpen={!!showDeleteConfirm}
                title="Delete Opportunity"
                message={`Are you sure you want to delete "${showDeleteConfirm?.title}"? This action cannot be undone.`}
                confirmText="Delete"
                onConfirm={handleDeleteOpportunity}
                onCancel={() => setShowDeleteConfirm(null)}
                loading={deleting}
                variant="danger"
            />
        </div>
    );
}
