'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    CheckCircle2, XCircle, ChevronRight, Search, Loader2, Sparkles
} from 'lucide-react';
import { useSettings } from '@/lib/settings-context';
import { APPS_CONFIG, STARTER_SET } from '@/lib/module-map';
import api from '@/lib/api';
import { toast } from 'react-hot-toast';
import clsx from 'clsx';

// Custom Confirmation Modal
const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = "Confirm", cancelText = "Cancel" }: any) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
            <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-white rounded-[32px] border border-gray-100 shadow-2xl w-full max-w-md p-8 relative"
            >
                <div className="flex flex-col items-center text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <Sparkles className="w-8 h-8" />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-gray-900">{title}</h3>
                        <p className="mt-2 text-sm text-gray-500 leading-relaxed font-medium">{message}</p>
                    </div>
                    <div className="flex gap-3 w-full mt-4">
                        <button onClick={onClose} className="flex-1 py-3.5 bg-gray-50 text-gray-600 rounded-2xl font-bold text-sm hover:bg-gray-100 transition-all border border-gray-100">
                            {cancelText}
                        </button>
                        <button onClick={() => { onConfirm(); onClose(); }} className="flex-1 py-3.5 rounded-2xl font-bold text-sm text-white bg-indigo-600 shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all">
                            {confirmText}
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

// Color palette for app icon backgrounds
const APP_COLORS: Record<string, { bg: string; text: string; shadow: string }> = {
    crm:      { bg: 'bg-blue-600',    text: 'text-white', shadow: 'shadow-blue-200' },
    projects: { bg: 'bg-violet-600',  text: 'text-white', shadow: 'shadow-violet-200' },
    hr:       { bg: 'bg-emerald-600', text: 'text-white', shadow: 'shadow-emerald-200' },
    finance:  { bg: 'bg-amber-500',   text: 'text-white', shadow: 'shadow-amber-200' },
    assets:   { bg: 'bg-orange-600',  text: 'text-white', shadow: 'shadow-orange-200' },
    insights: { bg: 'bg-rose-600',    text: 'text-white', shadow: 'shadow-rose-200' },
    tools:    { bg: 'bg-indigo-600',  text: 'text-white', shadow: 'shadow-indigo-200' },
};

export default function AppsManagementPage() {
    const router = useRouter();
    const { company, refreshSettings } = useSettings();
    const [saving, setSaving] = useState(false);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [search, setSearch] = useState('');

    const [enabledApps, setEnabledApps] = useState<string[]>([]);
    const [enabledModules, setEnabledModules] = useState<string[]>([]);

    useEffect(() => {
        if (company) {
            setEnabledApps(company.enabledApps || []);
            setEnabledModules(company.enabledModules || []);
        }
    }, [company]);

    const handleToggleApp = async (appId: string) => {
        const newApps = enabledApps.includes(appId) ? enabledApps.filter(id => id !== appId) : [...enabledApps, appId];
        setEnabledApps(newApps);
        try {
            await api.patch('/api/company-config/apps', { apps: newApps });
            toast.success('App updated');
            refreshSettings();
        } catch { toast.error('Failed to update app'); }
    };

    const handleResetDefaults = async () => {
        setSaving(true);
        try {
            await Promise.all([
                api.patch('/api/company-config/apps', { apps: STARTER_SET.apps }),
                api.patch('/api/company-config/modules', { modules: STARTER_SET.modules })
            ]);
            setEnabledApps(STARTER_SET.apps);
            setEnabledModules(STARTER_SET.modules);
            toast.success('Restored Digital Company configuration');
            refreshSettings();
        } catch { toast.error('Failed to reset defaults'); }
        finally { setSaving(false); }
    };

    const filteredApps = APPS_CONFIG.filter(app =>
        app.name.toLowerCase().includes(search.toLowerCase()) ||
        app.description.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="h-full flex flex-col overflow-hidden">
            <ConfirmationModal
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={handleResetDefaults}
                title="Restore Default Mode?"
                message="This will enable the recommended set of core apps and modules for a digital company. Your custom settings will be overwritten."
                confirmText="Restore Configuration"
                cancelText="Keep Current"
            />

            {/* Top Bar */}
            <div className="flex items-center justify-between px-8 pt-8 pb-4 flex-shrink-0">
                <div>
                    <h1 className="text-2xl font-black text-gray-900">App Management</h1>
                    <p className="text-sm text-gray-400 font-medium mt-0.5">
                        <span className="text-indigo-600 font-bold">{enabledApps.length}</span> of {APPS_CONFIG.length} apps enabled
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search apps..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9 pr-4 py-2.5 border border-gray-200 rounded-2xl text-sm font-medium bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 w-48"
                        />
                    </div>
                    {/* Default Mode Button */}
                    <button
                        onClick={() => setIsConfirmOpen(true)}
                        disabled={saving}
                        title="Restore Digital Company defaults"
                        className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-2xl text-sm font-bold hover:bg-amber-100 transition-all shadow-sm shadow-amber-100/50"
                    >
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Default Mode
                    </button>
                </div>
            </div>

            {/* Apps Grid */}
            <div className="flex-1 overflow-y-auto px-8 pb-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-4 pt-2">
                    <AnimatePresence>
                        {filteredApps.map((app, index) => {
                            const isEnabled = enabledApps.includes(app.id);
                            const activeModuleCount = app.modules.filter(m => enabledModules.includes(m.id)).length;
                            const colors = APP_COLORS[app.id] || { bg: 'bg-gray-600', text: 'text-white', shadow: 'shadow-gray-200' };
                            return (
                                <motion.div
                                    key={app.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ delay: index * 0.04 }}
                                    className="flex flex-col items-center gap-2 group"
                                >
                                    {/* App Icon */}
                                    <div className="relative w-full">
                                        <button
                                            onClick={() => router.push(`/dashboard/settings/apps/${app.id}/config`)}
                                            className={clsx(
                                                "w-full aspect-square rounded-[28px] flex items-center justify-center shadow-xl transition-all duration-300 group-hover:scale-105 group-hover:-translate-y-1",
                                                colors.bg,
                                                colors.shadow,
                                                !isEnabled && "opacity-40 grayscale"
                                            )}
                                        >
                                            <app.icon className={clsx("w-10 h-10", colors.text)} />
                                        </button>

                                        {/* Enable/Disable badge */}
                                        <button
                                            onClick={() => handleToggleApp(app.id)}
                                            className={clsx(
                                                "absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-md transition-all",
                                                isEnabled ? "bg-green-500" : "bg-gray-300"
                                            )}
                                        >
                                            {isEnabled
                                                ? <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                                : <XCircle className="w-3.5 h-3.5 text-white" />
                                            }
                                        </button>
                                    </div>

                                    {/* App Name */}
                                    <p className={clsx(
                                        "text-xs font-bold text-center leading-tight transition-colors",
                                        isEnabled ? "text-gray-800" : "text-gray-400"
                                    )}>
                                        {app.name}
                                    </p>

                                    {/* Module count */}
                                    <p className="text-[10px] text-gray-400 font-medium">
                                        {activeModuleCount}/{app.modules.length} modules
                                    </p>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>

                {/* Quick Configure Strip */}
                <div className="mt-10 space-y-2">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-4">Quick Configure</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {filteredApps.map((app) => {
                            const isEnabled = enabledApps.includes(app.id);
                            const colors = APP_COLORS[app.id] || { bg: 'bg-gray-600', text: 'text-white', shadow: 'shadow-gray-200' };
                            return (
                                <button
                                    key={app.id}
                                    onClick={() => router.push(`/dashboard/settings/apps/${app.id}/config`)}
                                    className="flex items-center gap-3 p-3.5 bg-white rounded-2xl border border-gray-100 hover:border-indigo-100 hover:shadow-md transition-all text-left group"
                                >
                                    <div className={clsx("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm", colors.bg, !isEnabled && "opacity-40 grayscale")}>
                                        <app.icon className="w-5 h-5 text-white" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className={clsx("text-sm font-bold truncate", isEnabled ? "text-gray-900" : "text-gray-400")}>{app.name}</p>
                                        <p className="text-[10px] text-gray-400 truncate font-medium">{app.description}</p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
