'use client';

import { useState } from 'react';
import { useAuth } from '../../../../lib/auth-context';
import api from '../../../../lib/api';
import { FileText, Cpu, AlertTriangle, CheckCircle2, ShieldAlert, Sparkles, Send } from 'lucide-react';
import clsx from 'clsx';

interface ContractAnalysis {
    title: string;
    parties: string[];
    value: string;
    dates: {
        effectiveDate: string;
        expirationDate: string;
    };
    keyObligations: string[];
    risks: string[];
}

export default function ContractAnalysisPage() {
    const { token } = useAuth();
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null);

    const handleAnalyze = async () => {
        if (!text.trim()) {
            setError('Please paste contract text first.');
            return;
        }

        setError('');
        setLoading(true);
        setAnalysis(null);

        try {
            const res = await api.post('/api/sales/contracts/analyze', { text });
            setAnalysis(res.data.analysis);
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.error || err.response?.data?.message || 'Failed to analyze contract');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-8 flex flex-col sm:flex-row gap-6">
            {/* Left Side: Input */}
            <div className="w-full sm:w-1/2 flex flex-col space-y-4">
                <div className="border-b pb-4">
                    <h1 className="text-2xl font-bold font-heading text-gray-900 flex items-center">
                        <FileText className="w-6 h-6 mr-3 text-indigo-600" />
                        AI Contract Intelligence
                    </h1>
                    <p className="text-gray-500 mt-1">Paste your legal text below to instantly extract key terms, obligations, and identify business risks using AI.</p>
                </div>

                <div className="card p-5 flex flex-col flex-1">
                    <label className="text-sm font-semibold text-gray-700 mb-2">Contract Text / Agreement</label>
                    <textarea
                        className="input flex-1 min-h-[400px] resize-none text-sm p-4 font-mono mb-4 text-gray-600"
                        placeholder="Paste MSA, SOW, or NDA text here..."
                        value={text}
                        onChange={e => setText(e.target.value)}
                    />
                    <div className="flex justify-between items-center">
                        <span className="text-xs text-gray-400">{text.length} characters</span>
                        <button
                            onClick={handleAnalyze}
                            disabled={loading || text.length === 0}
                            className="btn-primary flex items-center gap-2"
                        >
                            {loading ? (
                                <Cpu className="w-4 h-4 animate-pulse" />
                            ) : (
                                <Sparkles className="w-4 h-4" />
                            )}
                            {loading ? 'Analyzing...' : 'Analyze Contract'}
                        </button>
                    </div>
                    {error && <p className="text-sm text-red-600 font-medium mt-3">{error}</p>}
                </div>
            </div>

            {/* Right Side: Output */}
            <div className="w-full sm:w-1/2 flex flex-col space-y-4">
                <div className="border-b pb-4 mt-6 sm:mt-0 opacity-0 hidden sm:block">
                    <h1 className="text-2xl font-bold font-heading text-transparent">Placeholder</h1>
                    <p className="text-transparent mt-1">Placeholder</p>
                </div>

                <div className={clsx("card p-6 flex flex-col flex-1", !analysis && !loading && "bg-gray-50/50 justify-center items-center border-dashed border-2")}>
                    {!analysis && !loading && (
                        <div className="text-center text-gray-400">
                            <Cpu className="w-16 h-16 mx-auto mb-4 opacity-50 text-indigo-300" />
                            <h3 className="text-lg font-medium text-gray-600 mb-1">Awaiting Contract</h3>
                            <p className="text-sm max-w-sm">Hit analyze to magically extract legal meta-data and flag abnormal constraints using LLMs.</p>
                        </div>
                    )}

                    {loading && (
                        <div className="space-y-6 animate-pulse">
                            <div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="h-20 bg-gray-100 rounded"></div>
                                <div className="h-20 bg-gray-100 rounded"></div>
                            </div>
                            <div className="h-32 bg-gray-100 rounded"></div>
                            <div className="h-32 bg-indigo-50 rounded"></div>
                        </div>
                    )}

                    {analysis && !loading && (
                        <div className="space-y-6">
                            <div className="border-b border-gray-100 pb-4">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 mb-2 inline-block">Analysis Complete</span>
                                <h2 className="text-xl font-bold text-gray-900 leading-tight">{analysis.title || 'Untitled Document'}</h2>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                    <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-2">Deal Value</h4>
                                    <p className="text-lg font-bold text-emerald-700">{analysis.value || 'Not Specified'}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                    <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-2">Timeline</h4>
                                    <div className="text-sm flex flex-col gap-1 text-gray-700">
                                        <span><strong>Start:</strong> {analysis.dates?.effectiveDate || 'N/A'}</span>
                                        <span><strong>End:</strong> {analysis.dates?.expirationDate || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-3 flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4 text-gray-400" /> Parties Involved
                                </h4>
                                <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                                    {(analysis.parties || []).map((p, i) => <li key={i}>{p}</li>)}
                                </ul>
                            </div>

                            <div>
                                <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-3 flex items-center gap-1">
                                    <Target className="w-4 h-4 text-gray-400" /> Key Obligations
                                </h4>
                                <ul className="space-y-2">
                                    {(analysis.keyObligations || []).map((ob, i) => (
                                        <li key={i} className="text-sm text-gray-700 flex items-start gap-2 bg-blue-50/50 p-2.5 rounded-lg border border-blue-100">
                                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                                            {ob}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="bg-orange-50/50 border border-orange-100 p-5 rounded-xl">
                                <h4 className="text-xs uppercase font-bold tracking-wider text-orange-600 mb-3 flex items-center gap-1">
                                    <ShieldAlert className="w-4 h-4 text-orange-500" /> Identified Risks & Constraints
                                </h4>
                                {(analysis.risks && analysis.risks.length > 0) ? (
                                    <ul className="space-y-2">
                                        {analysis.risks.map((risk, i) => (
                                            <li key={i} className="text-sm text-orange-800 flex items-start gap-2">
                                                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 opacity-70" />
                                                <span>{risk}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-sm text-emerald-600 flex items-center gap-2 font-medium">
                                        <CheckCircle2 className="w-4 h-4" /> No major risks identified by the model.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// Need to import Target globally if used above. Adding to lucid-react import directly might be safer
import { Target } from 'lucide-react';
