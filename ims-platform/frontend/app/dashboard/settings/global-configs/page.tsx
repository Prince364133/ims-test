'use client';

import { motion } from 'framer-motion';
import { 
    Cloud, Globe, CheckCircle2, 
    Settings as SettingsIcon,
    Database, Mail, AlertTriangle, Cpu, Link2, Activity, ShieldCheck,
    BarChart3, Sparkles, ChevronRight
} from 'lucide-react';
import Link from 'next/link';
import { useSettings } from '@/lib/settings-context';
import clsx from 'clsx';

const GLOBAL_CONFIG_GROUPS = [
    {
        id: 'ai',
        title: 'AI & Intelligence',
        icon: Sparkles,
        color: 'indigo',
        href: '/dashboard/settings/ai',
        description: 'Used in CRM, HR, Analytics & Chat.',
        check: (s: any) => s.lastAiTestStatus === 'success',
        rawCheck: (s: any) => !!(s.openaiKey || s.geminiKey || s.groqKey),
        status: (s: any) => s.lastAiTestStatus
    },
    {
        id: 'db',
        title: 'Primary Database',
        icon: Database,
        color: 'emerald',
        href: '/dashboard/settings/database',
        description: 'Main operational data & session store.',
        check: (s: any) => s.lastDbTestStatus === 'success',
        rawCheck: (s: any) => !!(s.dbHost && s.dbName) || !!s.useManualUri,
        status: (s: any) => s.lastDbTestStatus
    },
    {
        id: 'storage',
        title: 'Cloud Storage',
        icon: Cloud,
        color: 'blue',
        href: '/dashboard/settings/storage',
        description: 'Used for Docs, HR, Finance & CRM.',
        check: (s: any) => s.lastStorageTestStatus === 'success',
        rawCheck: (s: any) => !!(s.cloudinaryCloudName || s.googleDriveServiceAccount),
        status: (s: any) => s.lastStorageTestStatus
    },
    {
        id: 'email',
        title: 'Email System',
        icon: Mail,
        color: 'purple',
        href: '/dashboard/settings/email',
        description: 'Sends notifications & verification codes.',
        check: (s: any) => s.lastEmailTestStatus === 'success',
        rawCheck: (s: any) => !!(s.smtpHost && s.emailFrom),
        status: (s: any) => s.lastEmailTestStatus
    },
    {
        id: 'webhooks',
        title: 'Webhooks',
        icon: Globe,
        color: 'orange',
        href: '/dashboard/settings/webhooks',
        description: 'Streams events to automation tools.',
        check: (s: any) => !!s.webhookUrl,
        rawCheck: (s: any) => !!s.webhookUrl,
        status: (s: any) => s.webhookUrl ? 'success' : 'none'
    },
    {
        id: 'crm',
        title: 'CRM Algorithms',
        icon: Activity,
        color: 'emerald',
        href: '/dashboard/settings/crm',
        description: 'Weights for lead and deal scoring.',
        check: (s: any) => !!s.salesConfig,
        rawCheck: (s: any) => !!s.salesConfig,
        status: (s: any) => s.salesConfig ? 'success' : 'none'
    },
    {
        id: 'integrations',
        title: 'External Apps',
        icon: BarChart3,
        color: 'blue',
        href: '/dashboard/settings/integrations',
        description: 'Plausible Analytics & meta integrations.',
        check: (s: any) => !!s.plausibleApiKey,
        rawCheck: (s: any) => !!s.plausibleApiKey,
        status: (s: any) => s.plausibleApiKey ? 'success' : 'none'
    }
];

const COLOR_MAP: Record<string, any> = {
    indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', border: 'border-indigo-100' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-100' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100' },
    purple: { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-100' },
    orange: { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-100' },
};

export default function GlobalConfigsPage() {
    const { settings } = useSettings();

    const totalEndpoints = GLOBAL_CONFIG_GROUPS.length;
    const connectedCount = GLOBAL_CONFIG_GROUPS.reduce((acc, group) => 
        acc + (group.check(settings || {}) ? 1 : 0), 0
    );
    const connectionRate = Math.round((connectedCount / totalEndpoints) * 100);

    return (
        <div className="max-w-7xl mx-auto space-y-12 pb-24 px-4 sm:px-6 lg:px-8">
            {/* Minimal Header */}
            <header className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-indigo-600 font-black text-[10px] tracking-[0.2em] uppercase mb-1">
                    <ShieldCheck className="w-4 h-4" />
                    Infrastructure
                </div>
                <h1 className="text-4xl font-black text-gray-900 tracking-tight">Global Configs</h1>
                <p className="text-gray-500 font-medium text-sm">Unified control center for platform-wide systems and credentials.</p>
            </header>

            {/* Small Dashboard */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Integrations', value: connectedCount, icon: Link2, color: 'text-blue-600', bg: 'bg-blue-50' },
                    { label: 'Active Status', value: 'Healthy', icon: Activity, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                    { label: 'System Uptime', value: '99.9%', icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                    { label: 'Setup Rate', value: `${connectionRate}%`, icon: Cpu, color: 'text-purple-600', bg: 'bg-purple-50' },
                ].map((stat, i) => (
                    <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="bg-white p-5 rounded-[24px] border border-gray-100 shadow-sm flex items-center gap-4"
                    >
                        <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", stat.bg)}>
                            <stat.icon className={clsx("w-5 h-5", stat.color)} />
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 leading-none mb-1">{stat.label}</p>
                            <p className="text-lg font-black text-gray-900 leading-none">{stat.value}</p>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Compact 4-Column Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {GLOBAL_CONFIG_GROUPS.map((group, index) => {
                    const colors = COLOR_MAP[group.color];
                    const testStatus = group.status(settings || {});
                    const isRawSet = group.rawCheck(settings || {});
                    
                    let statusLabel = 'Pending';
                    let statusColor = 'bg-gray-50 text-gray-400';
                    let dotColor = 'bg-gray-300';

                    if (testStatus === 'success') {
                        statusLabel = 'Connected';
                        statusColor = 'bg-emerald-50 text-emerald-600';
                        dotColor = 'bg-emerald-500 animate-pulse';
                    } else if (testStatus === 'failure') {
                        statusLabel = 'Failed';
                        statusColor = 'bg-red-50 text-red-600';
                        dotColor = 'bg-red-500';
                    } else if (isRawSet) {
                        statusLabel = 'Untested';
                        statusColor = 'bg-amber-50 text-amber-600';
                        dotColor = 'bg-amber-500';
                    }

                    return (
                        <motion.div
                            key={group.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: index * 0.05 }}
                            className="bg-white rounded-[32px] border border-gray-100 p-6 flex flex-col group hover:border-indigo-100 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-500"
                        >
                            <div className="flex items-start justify-between mb-8">
                                <div className={clsx("p-4 rounded-2xl shadow-sm group-hover:scale-110 transition-transform duration-500", colors.bg)}>
                                    <group.icon className={clsx("w-6 h-6", colors.text)} />
                                </div>
                                <div className={clsx(
                                    "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5",
                                    statusColor
                                )}>
                                    <div className={clsx("w-1.5 h-1.5 rounded-full", dotColor)} />
                                    {statusLabel}
                                </div>
                            </div>

                            <div className="mb-6">
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-indigo-600 transition-colors">{group.title}</h3>
                                <p className="text-[11px] text-gray-400 font-medium leading-relaxed mt-1.5">
                                    {group.description}
                                </p>
                            </div>

                            <Link 
                                href={group.href}
                                className="mt-auto flex items-center justify-center gap-2 py-3 bg-gray-50 text-gray-900 text-[10px] font-black uppercase tracking-[0.15em] rounded-xl hover:bg-indigo-600 hover:text-white group-hover:shadow-lg group-hover:shadow-indigo-200 transition-all duration-300"
                            >
                                Configure <ChevronRight className="w-3 h-3" />
                            </Link>
                        </motion.div>
                    );
                })}
            </div>

            {/* Bottom Alert */}
            <div className="bg-gray-900 rounded-[32px] p-8 flex items-center justify-between overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full -mr-20 -mt-20 blur-3xl" />
                <div className="relative flex items-start gap-6">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center flex-shrink-0 animate-bounce">
                        <AlertTriangle className="w-6 h-6 text-amber-400" />
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-lg mb-1">Centralized System Control</h3>
                        <p className="text-gray-400 text-sm font-medium max-w-xl">
                            Any changes made to these infrastructure keys will propagate across all platform modules immediately. 
                            Ensure data integrity and test your connections.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
