'use client';

import { useState } from 'react';
import {
    Plus, Zap, Play, Pause, Trash2,
    Settings, ChevronRight, Bell, Mail,
    Database, UserPlus, Clock, Search,
    Activity, CheckCircle2, AlertCircle
} from 'lucide-react';
import clsx from 'clsx';

const WORKFLOWS = [
    { id: 'WF-001', name: 'New Lead Welcome', trigger: 'Lead Created', action: 'Send Email', status: 'active', runs: 125, success: '98%' },
    { id: 'WF-002', name: 'Proposal Follow-up', trigger: 'Quote Sent', action: 'Wait 3 Days -> Send SMS', status: 'active', runs: 42, success: '100%' },
    { id: 'WF-003', name: 'High Value Lead Alert', trigger: 'Opportunity Value > $10k', action: 'Slack Notification', status: 'paused', runs: 8, success: '87%' },
    { id: 'WF-004', name: 'Contact Re-engagement', trigger: 'No activity for 30 days', action: 'Assign Task to Sales', status: 'active', runs: 210, success: '94%' },
];

export default function AutomationPage() {
    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Sales Automation</h1>
                    <p className="text-gray-500 text-sm">Automate repetitive tasks and streamline your sales processes.</p>
                </div>
                <button className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl transition-all shadow-md shadow-indigo-100 font-semibold text-sm">
                    <Plus className="w-4 h-4" />
                    Create Workflow
                </button>
            </div>

            {/* Automation Dashboard */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { label: 'Active Workflows', value: '4', icon: Zap, color: 'text-amber-600', bg: 'bg-amber-50' },
                    { label: 'Total Executions', value: '385', icon: Activity, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                    { label: 'Avg. Success Rate', value: '95%', icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
                ].map((stat, i) => (
                    <div key={i} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
                        <div className={clsx("w-12 h-12 rounded-xl flex items-center justify-center", stat.bg)}>
                            <stat.icon className={clsx("w-6 h-6", stat.color)} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                            <p className="text-2xl font-black text-gray-900">{stat.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Active Workflows Section */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                    <h2 className="font-bold text-gray-800">Your Automation Workflows</h2>
                    <div className="relative w-64">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Find a workflow..."
                            className="w-full pl-10 pr-4 py-1.5 bg-gray-50 border-transparent focus:bg-white focus:border-indigo-500 rounded-lg text-xs"
                        />
                    </div>
                </div>

                <div className="divide-y divide-gray-50">
                    {WORKFLOWS.map((wf) => (
                        <div key={wf.id} className="p-4 hover:bg-gray-50/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 group">
                            <div className="flex items-center gap-4">
                                <div className={clsx(
                                    "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                    wf.status === 'active' ? "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white" : "bg-gray-100 text-gray-400"
                                )}>
                                    <Zap className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-900 text-sm">{wf.name}</h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                                            <Play className="w-2.5 h-2.5" /> Trigger: {wf.trigger}
                                        </span>
                                        <ChevronRight className="w-3 h-3 text-gray-300" />
                                        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest flex items-center gap-1">
                                            Action: {wf.action}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-8">
                                <div className="hidden md:flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Executions</span>
                                    <span className="text-sm font-bold text-gray-700">{wf.runs}</span>
                                </div>
                                <div className="hidden md:flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Success</span>
                                    <span className="text-sm font-bold text-green-600">{wf.success}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {wf.status === 'active' ? (
                                        <button className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-all" title="Pause">
                                            <Pause className="w-4 h-4" />
                                        </button>
                                    ) : (
                                        <button className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-all" title="Resume">
                                            <Play className="w-4 h-4" />
                                        </button>
                                    )}
                                    <button className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-all">
                                        <Settings className="w-4 h-4" />
                                    </button>
                                    <button className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Component Selector Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-amber-500" /> Available Triggers
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                        {['Lead Created', 'Quote Accepted', 'Deal Closed', 'Payment Received', 'No Activity', 'Email Opened'].map(t => (
                            <div key={t} className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-[10px] font-bold text-gray-600 hover:border-indigo-300 hover:bg-white transition-all cursor-pointer uppercase">
                                {t}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-indigo-500" /> Available Actions
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                        {['Send Email', 'Slack Alert', 'Create Task', 'Update Status', 'Assign User', 'Wait Duration'].map(a => (
                            <div key={a} className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-[10px] font-bold text-indigo-600 hover:border-indigo-300 hover:bg-white transition-all cursor-pointer uppercase">
                                {a}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
