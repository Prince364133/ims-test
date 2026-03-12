'use client';

import { useEffect, useState } from 'react';
import { Save, AlertTriangle, Loader2, User, Key, Server, Mail, Settings, Shield, Plus, Building2, Database } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import saApi from '../../../lib/superadmin-api';
import { useSuperAdmin } from '../../../lib/superadmin-context';

export default function SettingsPage() {
    const { superAdmin, fetchSuperAdmin } = useSuperAdmin();
    const [settings, setSettings] = useState<any>(null);
    const [form, setForm] = useState<any>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [profileName, setProfileName] = useState('');
    const [profileEmail, setProfileEmail] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);

    const [activeTab, setActiveTab] = useState('platform');
    const [isTesting, setIsTesting] = useState(false);

    const testDbConnection = async () => {
        setIsTesting(true);
        try {
            const { data } = await saApi.post('/settings/test-db', form);
            toast.success(data.message);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Connection failed');
        } finally {
            setIsTesting(false);
        }
    };

    useEffect(() => {
        if (superAdmin) {
            setProfileName(superAdmin.name || '');
            setProfileEmail(superAdmin.email || '');
        }
        saApi.get('/settings').then(({ data }) => {
            setSettings(data.settings);
            setForm(data.settings);
        }).finally(() => setLoading(false));
    }, [superAdmin]);

    // Save Platform Settings
    const saveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await saApi.put('/settings', form);
            toast.success('Platform settings saved successfully');
        } catch {
            toast.error('Failed to save settings');
        }
        setSaving(false);
    };

    // Toggle Maintenance
    const toggleMaintenance = async () => {
        try {
            await saApi.post('/settings/toggle-maintenance');
            const { data } = await saApi.get('/settings');
            setForm(data.settings);
            toast.success(`Maintenance mode ${data.settings.maintenanceMode ? 'ENABLED' : 'DISABLED'}`);
        } catch {
            toast.error('Failed to toggle maintenance mode');
        }
    };

    // Save Profile
    const saveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            await saApi.put('/auth/profile', { name: profileName, email: profileEmail });
            toast.success('Profile updated successfully');
            await fetchSuperAdmin();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to update profile');
        }
        setSavingProfile(false);
    };

    // Save Password
    const savePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 8) return toast.error('Password must be at least 8 characters');
        if (!currentPassword) return toast.error('Current password is required');

        setSavingPassword(true);
        try {
            await saApi.put('/auth/change-password', { currentPassword, newPassword });
            toast.success('Password changed safely');
            setCurrentPassword('');
            setNewPassword('');
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to change password');
        }
        setSavingPassword(false);
    };

    if (loading) return (
        <div className="flex h-64 items-center justify-center">
            <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
        </div>
    );

    const tabs = [
        { id: 'platform', label: 'Platform Configuration', icon: Settings },
        { id: 'smtp', label: 'Email & SMTP', icon: Mail },
        { id: 'google', label: 'Google Integration', icon: Globe },
        { id: 'profile', label: 'My Security & Profile', icon: Shield },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <Toaster position="top-center" />

            {/* Header */}
            <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">System Configuration</h1>
                <p className="text-slate-500 font-medium mt-1 uppercase tracking-wider text-[10px]">Master control suite for platform infrastructure and security</p>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-4 border-b border-slate-100 pb-px mb-8">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-3 px-6 py-4 transition-all font-black text-[11px] uppercase tracking-[0.15em] border-b-2 ${activeTab === tab.id
                            ? 'border-sky-500 text-sky-600 bg-sky-50/50 rounded-t-2xl'
                            : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-t-2xl'
                            }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Platform Settings Tab */}
            {activeTab === 'platform' && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {/* Hero Section / Maintenance */}
                    <div className="relative overflow-hidden rounded-[2.5rem] bg-slate-900 p-1 px-1 shadow-2xl">
                        <div className={`p-8 sm:p-10 rounded-[2.4rem] flex flex-col md:flex-row items-center justify-between gap-8 transition-all relative overflow-hidden ${form.maintenanceMode ? 'bg-rose-500/10 border-rose-500/20' : 'bg-slate-900 border-slate-800'}`}>
                            <div className="flex items-center gap-8 relative z-10">
                                <div className={`w-20 h-20 rounded-3xl flex items-center justify-center border-2 backdrop-blur-xl ${form.maintenanceMode ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-white/5 text-slate-400 border-white/10'}`}>
                                    <AlertTriangle className="w-10 h-10" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h3 className="text-2xl font-black text-white tracking-tight uppercase">Platform State</h3>
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${form.maintenanceMode ? 'bg-rose-500 text-white animate-pulse' : 'bg-emerald-500 text-white'}`}>
                                            {form.maintenanceMode ? 'Maintenance' : 'Operational'}
                                        </span>
                                    </div>
                                    <p className="text-sm font-medium text-slate-400 mt-2 max-w-xl leading-relaxed">
                                        Global traffic control. Enabling maintenance mode redirects all non-administrative users to a custom service portal.
                                    </p>
                                </div>
                            </div>
                            <button type="button" onClick={toggleMaintenance}
                                className={`px-12 py-5 rounded-2xl text-[12px] font-black uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-95 flex-shrink-0 relative z-10 border-b-4 ${form.maintenanceMode
                                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-700 shadow-emerald-500/30'
                                    : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-800 shadow-rose-600/30'
                                    }`}>
                                {form.maintenanceMode ? 'Resume Operations' : 'Initiate Maintenance'}
                            </button>
                        </div>
                    </div>

                    <form onSubmit={saveSettings} className="grid grid-cols-1 xl:grid-cols-3 gap-8 pb-12">
                        {/* Primary Configuration Column */}
                        <div className="xl:col-span-2 space-y-8">
                            {/* Database Configuration Card */}
                            <div className="bg-white border-2 border-slate-100 rounded-[2.5rem] shadow-xl shadow-slate-200/50 p-8 sm:p-10 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full -mr-32 -mt-32 opacity-40 group-hover:scale-110 transition-transform duration-700" />

                                <div className="flex items-center gap-5 mb-10 pb-6 border-b border-slate-100 relative z-10">
                                    <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/40">
                                        <Database className="w-7 h-7 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Infrastructure Node</h2>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Primary cluster configuration for platform-wide systems</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10">
                                    <div className="md:col-span-8">
                                        <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Database Cluster Host</label>
                                        <div className="relative">
                                            <input type="text" value={form.dbHost || ''} onChange={e => setForm({ ...form, dbHost: e.target.value })}
                                                placeholder="cluster0.mongodb.net"
                                                className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                                            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                                <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 transition-all">
                                                    <input type="checkbox" checked={form.dbSrv} onChange={e => setForm({ ...form, dbSrv: e.target.checked })} className="sr-only peer" />
                                                    <div className={`w-3 h-3 rounded-full ${form.dbSrv ? 'bg-indigo-600 shadow-sm shadow-indigo-500' : 'bg-slate-300'}`} />
                                                    <span className="text-[9px] font-black uppercase text-slate-500">SRV</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="md:col-span-4">
                                        <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Target Port</label>
                                        <input type="number" value={form.dbPort || ''} onChange={e => setForm({ ...form, dbPort: e.target.value })}
                                            placeholder="27017" disabled={form.dbSrv}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono disabled:opacity-50" />
                                    </div>

                                    <div className="md:col-span-6">
                                        <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Administrative Username</label>
                                        <input type="text" value={form.dbUser || ''} onChange={e => setForm({ ...form, dbUser: e.target.value })}
                                            placeholder="root-admin"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                                    </div>

                                    <div className="md:col-span-6">
                                        <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Secure Passkey</label>
                                        <input type="password" value={form.dbPass || ''} onChange={e => setForm({ ...form, dbPass: e.target.value })}
                                            placeholder="••••••••••••"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                                    </div>

                                    <div className="md:col-span-12">
                                        <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Default Database Index</label>
                                        <input type="text" value={form.dbName || ''} onChange={e => setForm({ ...form, dbName: e.target.value })}
                                            placeholder="platform_main_db"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                                    </div>
                                </div>

                                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between p-6 rounded-3xl bg-amber-50 border-2 border-amber-100 relative z-10 gap-4">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center"><AlertTriangle className="w-5 h-5 text-amber-600" /></div>
                                        <div>
                                            <p className="text-xs font-black text-amber-900 uppercase">Critical Infrastructure Warning</p>
                                            <p className="text-[10px] font-bold text-amber-600/80 uppercase tracking-tight">Changes here update the core connection string. Data persistence relies on these settings.</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button type="button" onClick={testDbConnection} disabled={isTesting}
                                            className="btn-secondary px-6 py-3 text-[10px] font-black uppercase text-amber-700 hover:text-amber-900 border-amber-200 disabled:opacity-50 flex items-center gap-2">
                                            {isTesting && <Loader2 className="w-3 h-3 animate-spin" />}
                                            Validate Node
                                        </button>
                                        <button type="submit" disabled={saving} onClick={saveSettings}
                                            className="px-6 py-3 bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-all shadow-lg shadow-amber-600/20 active:scale-95">
                                            Apply Node Settings
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Regional & Branding Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="bg-white border-2 border-slate-100 rounded-[2.5rem] p-8 shadow-xl shadow-slate-200/40">
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100"><Shield className="w-5 h-5 text-emerald-600" /></div>
                                        <h4 className="text-[12px] font-black text-slate-900 uppercase tracking-widest">Growth Parameters</h4>
                                    </div>
                                    <div className="space-y-6">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2.5 ml-1">Standard Trial Horizon</label>
                                            <div className="relative">
                                                <input type="number" value={form.trialDays || 0} onChange={e => setForm({ ...form, trialDays: +e.target.value })}
                                                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all" />
                                                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-300 uppercase">Days</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2.5 ml-1">Default Platform Currency</label>
                                            <select value={form.currency || 'INR'} onChange={e => setForm({ ...form, currency: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all appearance-none cursor-pointer">
                                                <option value="INR text-bold">INR (₹) - Indian Rupee</option>
                                                <option value="USD">USD ($) - US Dollar</option>
                                                <option value="EUR">EUR (€) - Euro</option>
                                                <option value="GBP">GBP (£) - British Pound</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white border-2 border-slate-100 rounded-[2.5rem] p-8 shadow-xl shadow-slate-200/40">
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center border border-sky-100"><Settings className="w-5 h-5 text-sky-600" /></div>
                                        <h4 className="text-[12px] font-black text-slate-900 uppercase tracking-widest">Automation Policy</h4>
                                    </div>
                                    <div className="space-y-6">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2.5 ml-1">Max Pay Recovery Retries</label>
                                            <input type="number" value={form.maxAutopayRetries || 0} onChange={e => setForm({ ...form, maxAutopayRetries: +e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 transition-all" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2.5 ml-1">Recovery Retry Window</label>
                                            <div className="relative">
                                                <input type="number" value={form.autopayRetryIntervalDays || 0} onChange={e => setForm({ ...form, autopayRetryIntervalDays: +e.target.value })}
                                                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 transition-all" />
                                                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-300 uppercase">Days</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Secondary Navigation / Meta */}
                        <div className="space-y-8">
                            {/* Visual Identity Section */}
                            <div className="bg-white border-2 border-slate-100 rounded-[3rem] p-8 shadow-2xl shadow-slate-200/30 overflow-hidden relative">
                                <div className="absolute top-0 left-0 w-full h-2 bg-sky-500" />
                                <h4 className="text-[13px] font-black text-slate-900 uppercase tracking-[0.2em] mb-8 flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-sky-600 flex items-center justify-center shadow-lg shadow-sky-500/30">
                                        <Settings className="w-4 h-4 text-white" />
                                    </div>
                                    Visual Identity
                                </h4>

                                <div className="space-y-6">
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Platform Name</label>
                                        <input type="text" value={form.platformName || ''} onChange={e => setForm({ ...form, platformName: e.target.value })}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-sky-500 transition-all group-hover:bg-white" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Platform Tagline</label>
                                        <input type="text" value={form.brandingTagline || ''} onChange={e => setForm({ ...form, brandingTagline: e.target.value })}
                                            placeholder="Enterprise Management Excellence"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-sky-500 transition-all group-hover:bg-white" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Support Endpoint</label>
                                        <input type="email" value={form.supportEmail || ''} onChange={e => setForm({ ...form, supportEmail: e.target.value })}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-sky-500 transition-all font-mono group-hover:bg-white" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="group">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Brand Theme Color</label>
                                            <div className="flex items-center gap-3">
                                                <input type="color" value={form.themeColor || '#4f46e5'} onChange={e => setForm({ ...form, themeColor: e.target.value })}
                                                    className="w-14 h-14 bg-slate-50 border-2 border-slate-100 rounded-2xl p-1 cursor-pointer focus:outline-none focus:border-sky-500 transition-all" />
                                                <input type="text" value={form.themeColor || ''} onChange={e => setForm({ ...form, themeColor: e.target.value })}
                                                    className="flex-1 bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-4 text-slate-900 font-bold text-xs focus:outline-none focus:border-sky-500 transition-all font-mono" />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Platform Logo URL</label>
                                        <input type="text" value={form.logoUrl || ''} onChange={e => setForm({ ...form, logoUrl: e.target.value })}
                                            placeholder="https://example.com/logo.png"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-sky-500 transition-all font-mono group-hover:bg-white text-xs" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Favicon URL</label>
                                        <input type="text" value={form.faviconUrl || ''} onChange={e => setForm({ ...form, faviconUrl: e.target.value })}
                                            placeholder="https://example.com/favicon.ico"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-sky-500 transition-all font-mono group-hover:bg-white text-xs" />
                                    </div>
                                </div>
                            </div>

                            {/* Company Information Card */}
                            <div className="bg-white border-2 border-slate-100 rounded-[3rem] p-8 shadow-2xl shadow-slate-200/30 overflow-hidden relative">
                                <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500" />
                                <h4 className="text-[13px] font-black text-slate-900 uppercase tracking-[0.2em] mb-8 flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                                        <Building2 className="w-4 h-4 text-white" />
                                    </div>
                                    Corporate Nexus
                                </h4>

                                <div className="space-y-6">
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Legal Entity Name</label>
                                        <input type="text" value={form.companyLegalName || ''} onChange={e => setForm({ ...form, companyLegalName: e.target.value })}
                                            placeholder="IMS Global Solutions Ltd."
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-emerald-500 transition-all group-hover:bg-white" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Headquarters (Address)</label>
                                        <textarea value={form.companyAddress || ''} onChange={e => setForm({ ...form, companyAddress: e.target.value })}
                                            rows={3}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-emerald-500 transition-all group-hover:bg-white" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Corporate Contact (Phone)</label>
                                        <input type="text" value={form.companyPhone || ''} onChange={e => setForm({ ...form, companyPhone: e.target.value })}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-emerald-500 transition-all group-hover:bg-white" />
                                    </div>
                                    <div className="group">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-3 ml-1">Digital Presence (Website)</label>
                                        <input type="text" value={form.companyWebsite || ''} onChange={e => setForm({ ...form, companyWebsite: e.target.value })}
                                            placeholder="https://imsglobal.com"
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:border-emerald-500 transition-all group-hover:bg-white" />
                                    </div>
                                </div>
                            </div>

                            {/* Inbound Policy */}
                            <div className={`p-8 rounded-[3rem] border-2 transition-all relative group shadow-2xl ${form.allowSelfRegistration ? 'bg-indigo-600 border-indigo-700 shadow-indigo-600/20' : 'bg-white border-slate-100 shadow-slate-200/20'}`}>
                                <h4 className={`text-[13px] font-black uppercase tracking-[0.2em] mb-6 flex items-center gap-3 ${form.allowSelfRegistration ? 'text-white' : 'text-slate-900'}`}>
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-lg transition-colors ${form.allowSelfRegistration ? 'bg-white text-indigo-600 shadow-white/20' : 'bg-slate-100 text-slate-400'}`}>
                                        <Building2 className="w-4 h-4" />
                                    </div>
                                    Inbound Pipeline
                                </h4>
                                <p className={`text-xs font-medium leading-relaxed mb-8 ${form.allowSelfRegistration ? 'text-indigo-100' : 'text-slate-500'}`}>
                                    Permit unauthorized organizations to discover and register new environments.
                                </p>
                                <div className="flex items-center justify-between bg-black/5 p-4 rounded-2xl backdrop-blur-sm">
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${form.allowSelfRegistration ? 'text-white' : 'text-slate-400'}`}>
                                        {form.allowSelfRegistration ? 'Active Discovery' : 'Closed Loop'}
                                    </span>
                                    <div className="relative flex items-center">
                                        <input type="checkbox" checked={form.allowSelfRegistration ?? true}
                                            onChange={e => setForm({ ...form, allowSelfRegistration: e.target.checked })}
                                            className="peer sr-only" />
                                        <div className={`w-12 h-6 rounded-full peer transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all ${form.allowSelfRegistration ? 'bg-emerald-400 after:translate-x-6 shadow-lg shadow-emerald-500/40' : 'bg-slate-300'}`}></div>
                                    </div>
                                </div>
                            </div>

                            <button type="submit" disabled={saving}
                                className="w-full group relative flex items-center justify-center gap-4 py-8 bg-slate-900 hover:bg-black text-white rounded-[3rem] transition-all transform hover:-translate-y-1 shadow-2xl shadow-slate-900/40 active:scale-95 overflow-hidden">
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                                {saving ? <Loader2 className="w-6 h-6 animate-spin text-sky-500" /> : <Save className="w-6 h-6 text-emerald-500" />}
                                <div className="flex flex-col items-start leading-none">
                                    <span className="text-[14px] font-black uppercase tracking-[0.25em]">Sync Systems</span>
                                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">Commit changes to global state</span>
                                </div>
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* SMTP configuration Tab */}
            {activeTab === 'smtp' && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <form onSubmit={saveSettings} className="bg-white border-2 border-slate-100 rounded-[3rem] shadow-2xl shadow-slate-200/40 p-10 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50 rounded-full -mr-48 -mt-48 opacity-40 group-hover:scale-110 transition-transform duration-1000" />

                        <div className="flex items-center gap-6 mb-12 pb-8 border-b border-slate-100 relative z-10">
                            <div className="w-16 h-16 rounded-[1.5rem] bg-slate-900 flex items-center justify-center shadow-2xl shadow-slate-900/20">
                                <Mail className="w-8 h-8 text-indigo-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">SMTP Infrastructure</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Global outbound communication matrix</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 relative z-10">
                            <div className="md:col-span-9">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Relay Endpoint (Host)</label>
                                <input type="text" value={form.smtpHost || ''} onChange={e => setForm({ ...form, smtpHost: e.target.value })}
                                    placeholder="smtp.sendgrid.net"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                            </div>
                            <div className="md:col-span-3">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Traffic Port</label>
                                <input type="number" value={form.smtpPort || ''} onChange={e => setForm({ ...form, smtpPort: +e.target.value })}
                                    placeholder="587"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                            </div>

                            <div className="md:col-span-6">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Originator Identity (From Email)</label>
                                <input type="email" value={form.smtpFrom || ''} onChange={e => setForm({ ...form, smtpFrom: e.target.value })}
                                    placeholder="noreply@platform.com"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                            </div>
                            <div className="md:col-span-6">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Sender Alias (From Name)</label>
                                <input type="text" value={form.smtpFromName || ''} onChange={e => setForm({ ...form, smtpFromName: e.target.value })}
                                    placeholder="Notifications"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all" />
                            </div>

                            <div className="md:col-span-6">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Authorization Username</label>
                                <input type="text" value={form.smtpUser || ''} onChange={e => setForm({ ...form, smtpUser: e.target.value })}
                                    placeholder="apikey"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                            </div>
                            <div className="md:col-span-6">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Authorization Secret (Passkey)</label>
                                <input type="password" value={form.smtpPass || ''} onChange={e => setForm({ ...form, smtpPass: e.target.value })}
                                    placeholder="••••••••••••"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono" />
                            </div>
                        </div>

                        <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="flex items-center gap-4 text-slate-400">
                                <Shield className="w-5 h-5" />
                                <span className="text-[10px] font-black uppercase tracking-widest leading-none">Encrypted TLS/SSL protocols are enforced by default</span>
                            </div>
                            <button type="submit" disabled={saving}
                                className="group relative flex items-center gap-4 px-10 py-5 bg-slate-900 hover:bg-black text-white rounded-2xl transition-all shadow-2xl active:scale-95 overflow-hidden">
                                {saving ? <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> : <Save className="w-5 h-5 text-emerald-400" />}
                                <span className="text-[12px] font-black uppercase tracking-[0.2em]">Sync Network Stack</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Google Integration Tab */}
            {activeTab === 'google' && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <form onSubmit={saveSettings} className="bg-white border-2 border-slate-100 rounded-[3rem] shadow-2xl shadow-slate-200/40 p-10 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-50 rounded-full -mr-48 -mt-48 opacity-40 group-hover:scale-110 transition-transform duration-1000" />

                        <div className="flex items-center gap-6 mb-12 pb-8 border-b border-slate-100 relative z-10">
                            <div className="w-16 h-16 rounded-[1.5rem] bg-slate-900 flex items-center justify-center shadow-2xl shadow-slate-900/20">
                                <Globe className="w-8 h-8 text-emerald-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Google Infrastructure</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Global Google Workspace & Cloud Integration</p>
                            </div>
                        </div>

                        <div className="space-y-8 relative z-10">
                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Google Sheets ID (Global Docs)</label>
                                <input type="text" value={form.googleSheetsId || ''} onChange={e => setForm({ ...form, googleSheetsId: e.target.value })}
                                    placeholder="13YsqjdRm6kzm7y-B_jc9jNhk6WJ9kTGv2bPAbYcSGpQ"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono" />
                            </div>

                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Service Account Key (JSON)</label>
                                <div className="relative">
                                    <textarea value={form.googleServiceAccount || ''} onChange={e => setForm({ ...form, googleServiceAccount: e.target.value })}
                                        placeholder='{ "type": "service_account", ... }'
                                        rows={8}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-slate-900 font-bold text-xs focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono" />
                                    <div className="absolute top-4 right-4 animate-pulse">
                                        <div className="p-2 bg-emerald-500/10 rounded-lg">
                                            <Lock className="w-4 h-4 text-emerald-500" />
                                        </div>
                                    </div>
                                </div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-2 px-1">
                                    Paste the complete JSON key content file from Google Cloud Console. This credential is encrypted at rest.
                                </p>
                            </div>
                        </div>

                        <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="flex items-center gap-4 text-emerald-600/60">
                                <Shield className="w-5 h-5" />
                                <span className="text-[10px] font-black uppercase tracking-widest leading-none text-slate-400">AES-256-CBC Encryption enforced for service account credentials</span>
                            </div>
                            <button type="submit" disabled={saving}
                                className="group relative flex items-center gap-4 px-10 py-5 bg-slate-900 hover:bg-black text-white rounded-2xl transition-all shadow-2xl active:scale-95 overflow-hidden">
                                {saving ? <Loader2 className="w-5 h-5 animate-spin text-emerald-400" /> : <Save className="w-5 h-5 text-emerald-400" />}
                                <span className="text-[12px] font-black uppercase tracking-[0.2em]">Deploy Google Config</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Profile & Security Tab */}
            {activeTab === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
                    {/* Master Profile Identity */}
                    <form onSubmit={saveProfile} className="bg-white border-2 border-slate-100 rounded-[3rem] shadow-2xl shadow-slate-200/40 p-10 h-fit relative border-t-8 border-t-emerald-500">
                        <div className="flex items-center gap-6 mb-10 pb-8 border-b border-slate-100">
                            <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center border-2 border-emerald-100 shadow-xl shadow-emerald-500/10">
                                <User className="w-8 h-8 text-emerald-600" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Master Profile</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Primary administrative identification</p>
                            </div>
                        </div>

                        <div className="space-y-8">
                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Universal Descriptor (Name)</label>
                                <div className="relative">
                                    <div className="absolute left-0 top-0 bottom-0 w-14 flex items-center justify-center border-r border-slate-100"><User className="w-5 h-5 text-slate-300" /></div>
                                    <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)} required
                                        placeholder="Administrator"
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-20 pr-6 py-5 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all placeholder:text-slate-300" />
                                </div>
                            </div>
                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Secure Contact Vector (Email)</label>
                                <div className="relative">
                                    <div className="absolute left-0 top-0 bottom-0 w-14 flex items-center justify-center border-r border-slate-100"><Mail className="w-5 h-5 text-slate-300" /></div>
                                    <input type="email" value={profileEmail} onChange={e => setProfileEmail(e.target.value)} required
                                        placeholder="admin@platform.com"
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-20 pr-6 py-5 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono placeholder:text-slate-300" />
                                </div>
                            </div>
                        </div>

                        <div className="mt-12">
                            <button type="submit" disabled={savingProfile}
                                className="w-full group relative flex items-center justify-center gap-4 py-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl transition-all shadow-2xl active:scale-95 overflow-hidden">
                                {savingProfile ? <Loader2 className="w-6 h-6 animate-spin" /> : <Save className="w-6 h-6" />}
                                <span className="text-[14px] font-black uppercase tracking-[0.2em]">Sync Profile Identity</span>
                            </button>
                        </div>
                    </form>

                    {/* Access Control & ROTATION */}
                    <form onSubmit={savePassword} className="bg-white border-2 border-slate-100 rounded-[3rem] shadow-2xl shadow-slate-200/40 p-10 h-fit relative border-t-8 border-t-rose-500 overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-50 rounded-full -mr-32 -mt-32 opacity-30 pointer-events-none" />

                        <div className="flex items-center gap-6 mb-10 pb-8 border-b border-slate-100 relative z-10">
                            <div className="w-16 h-16 rounded-2xl bg-rose-900 flex items-center justify-center shadow-2xl shadow-rose-900/20">
                                <Shield className="w-8 h-8 text-rose-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Access Control</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Master credential rotation module</p>
                            </div>
                        </div>

                        <div className="space-y-8 relative z-10">
                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">Current Validation Token (Legacy Password)</label>
                                <div className="relative">
                                    <div className="absolute left-0 top-0 bottom-0 w-14 flex items-center justify-center border-r border-slate-100"><Key className="w-5 h-5 text-slate-300" /></div>
                                    <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required placeholder="••••••••"
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-20 pr-6 py-5 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all placeholder:text-slate-300" />
                                </div>
                            </div>
                            <div className="group">
                                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-1">New Mastery Sequence (Next Password)</label>
                                <div className="relative">
                                    <div className="absolute left-0 top-0 bottom-0 w-14 flex items-center justify-center border-r border-slate-100"><Shield className="w-5 h-5 text-slate-300" /></div>
                                    <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required placeholder="Minimum 12 characters recommended" minLength={8}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-20 pr-6 py-5 text-slate-900 font-bold text-sm focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all placeholder:text-slate-300" />
                                </div>
                            </div>
                        </div>

                        <div className="mt-12 relative z-10">
                            <button type="submit" disabled={savingPassword}
                                className="w-full py-6 bg-rose-600 hover:bg-rose-700 text-white text-[14px] font-black uppercase tracking-[0.2em] rounded-2xl transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-4">
                                {savingPassword ? <Loader2 className="w-6 h-6 animate-spin" /> : <Shield className="w-6 h-6" />}
                                Rotate Access Keys
                            </button>
                        </div>

                        <div className="mt-8 p-4 bg-rose-50/50 rounded-2xl border border-rose-100 text-[10px] font-bold text-rose-600 uppercase tracking-tight flex items-center gap-3">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                            Critical: This action immediately invalidates current sessions and requires re-authentication.
                        </div>
                    </form>

                </div>
            )}

        </div>
    );
}
