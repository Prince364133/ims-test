'use client';

import { useState, useEffect } from 'react';
import { Database, ShieldCheck, ShieldAlert, Info, Save, Loader2, Check, ExternalLink, Activity, Eye, EyeOff, Trash2, AlertTriangle, Key, Terminal, Globe, Server, Hash, UserCircle, Lock, Database as DbIcon, Radio } from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useSettings } from '@/lib/settings-context';
import clsx from 'clsx';

import MigrationProgressBar from './MigrationProgressBar';

export default function DatabaseTab() {
    const { settings: globalSettings, refreshSettings: refreshGlobalSettings } = useSettings();
    const [saving, setSaving] = useState(false);
    
    // Database Config State
    const [dbHost, setDbHost] = useState('');
    const [dbPort, setDbPort] = useState(27017);
    const [dbUser, setDbUser] = useState('');
    const [dbPass, setDbPass] = useState('');
    const [dbName, setDbName] = useState('');
    const [dbSrv, setDbSrv] = useState(true);
    const [showPw, setShowPw] = useState(false);

    // Test Connection State
    const [testing, setTesting] = useState(false);
    const [testResult, setTestResult] = useState<{ status: 'success' | 'failure' | 'none', error?: string } | null>(null);

    // Migration State
    const [migrating, setMigrating] = useState(false);
    const [migrationStatus, setMigrationStatus] = useState<{
        status: 'none' | 'in-progress' | 'completed' | 'failed';
        currentModel: string;
        progress: number;
        error: string | null;
        completedModels: number;
        totalModels: number;
    }>({
        status: 'none',
        currentModel: '',
        progress: 0,
        error: null,
        completedModels: 0,
        totalModels: 0
    });

    // Data Management State
    const [clearAll, setClearAll] = useState(true);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [adminPass, setAdminPass] = useState('');
    const [isClearing, setIsClearing] = useState(false);
    const [showClearModal, setShowClearModal] = useState(false);

    useEffect(() => {
        if (globalSettings) {
            const isManual = !!globalSettings.useManualUri;
            setDbHost(isManual ? globalSettings.manualUri : globalSettings.dbHost || '');
            setDbPort(globalSettings.dbPort || 27017);
            setDbUser(globalSettings.dbUser || '');
            setDbPass(globalSettings.dbPass || '');
            setDbName(globalSettings.dbName || '');
            setDbSrv(globalSettings.dbSrv ?? true);
            
            if (globalSettings.lastDbTestStatus) {
                setTestResult({
                    status: globalSettings.lastDbTestStatus,
                    error: globalSettings.lastDbTestError
                });
            }
        }
    }, [globalSettings]);

    // Check for active migration on mount
    useEffect(() => {
        const checkActiveMigration = async () => {
            try {
                const { data } = await api.get('/api/settings/migration-status');
                if (data.status === 'in-progress') {
                    setMigrating(true);
                    setMigrationStatus(data);
                    startPolling();
                }
            } catch (err) {
                console.error('Failed to check migration status');
            }
        };
        checkActiveMigration();
    }, []);

    let pollInterval: NodeJS.Timeout | null = null;

    const startPolling = () => {
        if (pollInterval) clearInterval(pollInterval);
        
        pollInterval = setInterval(async () => {
            try {
                const { data } = await api.get('/api/settings/migration-status');
                setMigrationStatus(data);
                
                if (data.status === 'completed' || data.status === 'failed') {
                    if (pollInterval) clearInterval(pollInterval);
                    setMigrating(false);
                    if (data.status === 'completed') {
                        toast.success('Migration Completed Successfully!');
                        await refreshGlobalSettings();
                    }
                }
            } catch (err) {
                console.error('Migration polling error:', err);
            }
        }, 2000);
    };

    const saveDatabaseSettings = async () => {
        // Smart Auto-Correction Logic
        let correctedHost = dbHost;
        if (dbHost.includes('<db_password>') || dbHost.includes('<password>')) {
            if (dbPass) {
                correctedHost = correctedHost.replace('<db_password>', dbPass).replace('<password>', dbPass);
                setDbHost(correctedHost);
                toast.success('🪄 Seeded your password into the connection string!');
            }
        }
        
        if (correctedHost.includes('<username>') || correctedHost.includes('<db_username>')) {
            if (dbUser) {
                correctedHost = correctedHost.replace('<username>', dbUser).replace('<db_username>', dbUser);
                setDbHost(correctedHost);
            }
        }

        // Validation: Detect if placeholders remain after attempt to fix
        if (correctedHost.includes('<db_password>') || correctedHost.includes('<password>')) {
            toast.error('❌ Your connection string still has "<db_password>". Please replace it or enter a password above so we can fix it for you!');
            return;
        }

        const isUri = correctedHost.startsWith('mongodb+srv://') || correctedHost.startsWith('mongodb://');

        setSaving(true);
        try {
            await api.put('/api/settings', {
                dbHost: isUri ? '' : correctedHost,
                dbPort,
                dbUser,
                dbPass,
                dbName,
                dbSrv: true,
                useManualUri: isUri,
                manualUri: isUri ? correctedHost : ''
            });

            toast.success('Database configuration updated');
            await refreshGlobalSettings();
        } catch (e: any) {
            toast.error(e?.response?.data?.error || 'Failed to update database settings');
        } finally {
            setSaving(false);
        }
    };

    const startMigration = async () => {
        if (!window.confirm("CRITICAL: This will migrate ALL existing data to the new database. During this time, the system will be in read-only mode for some operations. Current data in the TARGET database (if any) will be EXTERMINATED. Proceed?")) {
            return;
        }

        const isUri = dbHost.startsWith('mongodb+srv://') || dbHost.startsWith('mongodb://');
        
        setMigrating(true);
        try {
            const { data } = await api.post('/api/settings/migrate-db', {
                dbHost: isUri ? '' : dbHost,
                dbPort,
                dbUser,
                dbPass,
                dbName,
                dbSrv: true,
                useManualUri: isUri,
                manualUri: isUri ? dbHost : ''
            });
            
            setMigrationStatus(data.status);
            startPolling();
            toast.success('Data migration started...');
        } catch (e: any) {
            toast.error(e?.response?.data?.error || 'Failed to start migration');
            setMigrating(false);
        }
    };

    const testConnection = async () => {
        // Smart Auto-Correction Logic
        let correctedHost = dbHost;
        if (dbHost.includes('<db_password>') || dbHost.includes('<password>')) {
            if (dbPass) {
                correctedHost = correctedHost.replace('<db_password>', dbPass).replace('<password>', dbPass);
                setDbHost(correctedHost);
            }
        }
        
        if (correctedHost.includes('<username>') || correctedHost.includes('<db_username>')) {
            if (dbUser) {
                correctedHost = correctedHost.replace('<username>', dbUser).replace('<db_username>', dbUser);
                setDbHost(correctedHost);
            }
        }

        // Validation: Detect if placeholders remain after attempt to fix
        if (correctedHost.includes('<db_password>') || correctedHost.includes('<password>')) {
            toast.error('❌ Your connection string still has "<db_password>". Please replace it or enter a password above so we can fix it for you!');
            return;
        }

        const isUri = correctedHost.startsWith('mongodb+srv://') || correctedHost.startsWith('mongodb://');

        setTesting(true);
        setTestResult(null);
        try {
            const { data } = await api.post('/api/settings/test-db', {
                dbHost: isUri ? '' : correctedHost,
                dbPort,
                dbUser,
                dbPass,
                dbName,
                dbSrv: true,
                useManualUri: isUri,
                manualUri: isUri ? correctedHost : ''
            });

            setTestResult({ status: 'success' });
            toast.success(data.message || 'Database connection successful!');
            await refreshGlobalSettings();
        } catch (e: any) {
            const errorMsg = e?.response?.data?.details || e?.response?.data?.error || 'Connection failed';
            setTestResult({ status: 'failure', error: errorMsg });
            toast.error('Database connection failed');
        } finally {
            setTesting(false);
        }
    };

    const handleClearData = async () => {
        if (!adminPass) return toast.error('Admin password is required');
        setIsClearing(true);
        try {
            const { data } = await api.post('/api/settings/clear-data', {
                password: adminPass,
                startDate,
                endDate,
                clearAll
            });
            toast.success(data.message || 'Data cleared successfully');
            setShowClearModal(false);
            setAdminPass('');
        } catch (e: any) {
            toast.error(e?.response?.data?.error || 'Failed to clear data');
        } finally {
            setIsClearing(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Database Connection Card */}
            <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden transition-all hover:shadow-md">
                <div className="flex items-center justify-between p-8 border-b border-gray-50 bg-gray-50/30">
                    <div className="flex items-center gap-4">
                        <div className="p-3.5 rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm border border-emerald-100/50">
                            <Database className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-gray-900 tracking-tight">Database Infrastructure</h2>
                            <p className="text-xs text-gray-400 font-medium">Core system data storage (MongoDB Atlas)</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {testResult?.status === 'success' ? (
                            <div className="px-4 py-1.5 bg-emerald-100/50 text-emerald-700 text-[10px] font-black uppercase tracking-wider rounded-xl border border-emerald-200/50 flex items-center gap-2">
                                <ShieldCheck className="w-3.5 h-3.5" /> 
                                <span>Connected</span>
                            </div>
                        ) : testResult?.status === 'failure' ? (
                            <div className="px-4 py-1.5 bg-red-100/50 text-red-700 text-[10px] font-black uppercase tracking-wider rounded-xl border border-red-200/50 flex items-center gap-2">
                                <ShieldAlert className="w-3.5 h-3.5" /> 
                                <span>Connection Failed</span>
                            </div>
                        ) : (
                            <div className="px-4 py-1.5 bg-gray-100/50 text-gray-700 text-[10px] font-black uppercase tracking-wider rounded-xl border border-gray-200/50 flex items-center gap-2">
                                <Info className="w-3.5 h-3.5" /> 
                                <span>Not Tested</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-8 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Host / URI */}
                        <div className="space-y-4 md:col-span-2">
                            <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                    <Globe className="w-4 h-4 text-emerald-500" />
                                    Cluster URL / Connection URI
                                </label>
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2 px-3 py-1 rounded-lg text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-100">
                                        <Hash className="w-3 h-3" />
                                        AUTO-DETECT MODE
                                    </div>
                                    <a 
                                        href="https://www.mongodb.com/cloud/atlas" 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-[10px] text-indigo-600 hover:text-indigo-700 font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                                    >
                                        Atlas Console <ExternalLink className="w-3 h-3" />
                                    </a>
                                </div>
                            </div>
                            <div className="relative group">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-hover:text-emerald-500 transition-colors">
                                    <Server className="w-4 h-4" />
                                </div>
                                <input
                                    type="text"
                                    value={dbHost}
                                    onChange={(e) => setDbHost(e.target.value)}
                                    placeholder="cluster0.abcde.mongodb.net or mongodb+srv://..."
                                    className="w-full pl-11 pr-4 py-4 bg-gray-50/50 border border-gray-100 rounded-2xl text-sm font-mono focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none"
                                />
                            </div>
                            <p className="text-[10px] text-gray-400">
                                Paste your cluster domain OR full connection string from Atlas. 
                            </p>
                        </div>

                        {/* Database Name */}
                        <div className="space-y-4">
                            <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                <DbIcon className="w-4 h-4 text-orange-500" />
                                Database Name
                            </label>
                            <input
                                type="text"
                                value={dbName}
                                onChange={(e) => setDbName(e.target.value)}
                                placeholder="ims_platform"
                                className="w-full px-4 py-4 bg-gray-50/50 border border-gray-100 rounded-2xl text-sm font-mono focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none"
                            />
                        </div>

                        {/* Username */}
                        <div className="space-y-4">
                            <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                <UserCircle className="w-4 h-4 text-blue-500" />
                                Database User
                            </label>
                            <input
                                type="text"
                                value={dbUser}
                                onChange={(e) => setDbUser(e.target.value)}
                                placeholder="root"
                                className="w-full px-4 py-4 bg-gray-50/50 border border-gray-100 rounded-2xl text-sm font-mono focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none"
                            />
                        </div>

                        {/* Password */}
                        <div className="space-y-4">
                            <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                <Lock className="w-4 h-4 text-red-500" />
                                Database Password
                            </label>
                            <div className="relative group">
                                <input
                                    type={showPw ? 'text' : 'password'}
                                    value={dbPass}
                                    onChange={(e) => setDbPass(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full px-4 pr-12 py-4 bg-gray-50/50 border border-gray-100 rounded-2xl text-sm font-mono focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none"
                                />
                                <button 
                                    type="button"
                                    onClick={() => setShowPw(!showPw)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Test Results Display */}
                    {testResult?.error && (
                        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex gap-3 animate-in fade-in slide-in-from-top-2">
                            <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0" />
                            <div className="space-y-1">
                                <p className="text-xs font-bold text-red-900 uppercase tracking-wider">Test Failed</p>
                                <p className="text-xs text-red-700 font-mono break-all">{testResult.error}</p>
                            </div>
                        </div>
                    )}

                    {/* Migration Progress Bar */}
                    <MigrationProgressBar 
                        status={migrationStatus.status}
                        currentModel={migrationStatus.currentModel}
                        progress={migrationStatus.progress}
                        error={migrationStatus.error}
                        completedModels={migrationStatus.completedModels}
                        totalModels={migrationStatus.totalModels}
                    />

                    <div className="pt-8 flex flex-wrap gap-4 justify-between border-t border-gray-50">
                        <button 
                            onClick={testConnection}
                            disabled={testing || migrating || !dbHost}
                            className="flex items-center gap-3 px-8 py-4 bg-emerald-50 text-emerald-700 rounded-2xl text-sm font-black uppercase tracking-widest hover:bg-emerald-100 active:scale-95 transition-all disabled:opacity-50 border border-emerald-100 shadow-sm"
                        >
                            {testing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Activity className="w-5 h-5" />}
                            {testing ? 'Verifying Path...' : 'Test Connection'}
                        </button>

                        {testResult?.status === 'success' && !migrating ? (
                            <button 
                                onClick={startMigration}
                                disabled={migrating}
                                className="flex items-center gap-3 px-12 py-4 bg-indigo-600 text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-xl shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 animate-in zoom-in-95"
                            >
                                <Database className="w-5 h-5" />
                                Save & Migrate Data
                            </button>
                        ) : (
                            <button 
                                onClick={saveDatabaseSettings}
                                disabled={saving || migrating}
                                className="flex items-center gap-3 px-12 py-4 bg-gray-900 text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-xl shadow-gray-200 hover:bg-gray-800 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                {saving ? 'UPDATING...' : 'Save Configuration'}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Bulk Data Management Card */}
            <div className="bg-red-50/30 rounded-[32px] border border-red-100 overflow-hidden transition-all hover:border-red-200">
                <div className="p-8 border-b border-red-100/50 bg-white/50 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3.5 rounded-2xl bg-red-100 text-red-600 border border-red-200/50">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-red-900 tracking-tight">Bulk Data Management</h2>
                            <p className="text-xs text-red-700/60 font-medium">Irreversible system cleanup actions</p>
                        </div>
                    </div>
                </div>

                <div className="p-8 space-y-6">
                    <div className="bg-white/80 border border-red-100 rounded-2xl p-6 flex gap-4">
                        <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
                        <div className="space-y-2">
                            <p className="text-sm font-bold text-red-900 leading-tight">Critical Warning</p>
                            <p className="text-xs text-red-800/80 leading-relaxed font-medium">
                                Clearing data will permanently delete all transactional records (Attendance, Tasks, Projects, Expenses, etc.) 
                                within the selected range. Admin accounts and system configurations will NOT be deleted.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-6">
                        <div className="flex items-center gap-6 px-2">
                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className="relative">
                                    <input
                                        type="radio"
                                        name="clearRange"
                                        checked={clearAll}
                                        onChange={() => setClearAll(true)}
                                        className="sr-only"
                                    />
                                    <div className={clsx(
                                        "w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center",
                                        clearAll ? "border-red-600 bg-red-600 scale-110" : "border-gray-300 bg-white"
                                    )}>
                                        {clearAll && <div className="w-2 h-2 rounded-full bg-white animate-in zoom-in-50" />}
                                    </div>
                                </div>
                                <span className={clsx("text-sm font-bold transition-colors", clearAll ? "text-red-900" : "text-gray-500 group-hover:text-gray-700")}>
                                    Delete All Records
                                </span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className="relative">
                                    <input
                                        type="radio"
                                        name="clearRange"
                                        checked={!clearAll}
                                        onChange={() => setClearAll(false)}
                                        className="sr-only"
                                    />
                                    <div className={clsx(
                                        "w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center",
                                        !clearAll ? "border-red-600 bg-red-600 scale-110" : "border-gray-300 bg-white"
                                    )}>
                                        {!clearAll && <div className="w-2 h-2 rounded-full bg-white animate-in zoom-in-50" />}
                                    </div>
                                </div>
                                <span className={clsx("text-sm font-bold transition-colors", !clearAll ? "text-red-900" : "text-gray-500 group-hover:text-gray-700")}>
                                    Custom Date Range
                                </span>
                            </label>
                        </div>

                        {!clearAll && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-300">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-red-900/40 ml-1">Start Date</label>
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={e => setStartDate(e.target.value)}
                                        className="w-full px-4 py-3 bg-white border border-red-100 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 transition-all"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-red-900/40 ml-1">End Date</label>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={e => setEndDate(e.target.value)}
                                        className="w-full px-4 py-3 bg-white border border-red-100 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 transition-all"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => setShowClearModal(true)}
                        className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-red-600 text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-lg shadow-red-200 hover:bg-red-700 hover:-translate-y-0.5 active:translate-y-0 transition-all border-b-4 border-red-800"
                    >
                        <Trash2 className="w-5 h-5" />
                        Clear Systems Data Now
                    </button>
                </div>
            </div>

            {/* Modal */}
            {showClearModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-gray-100">
                        <div className="p-8 space-y-6">
                            <div className="w-16 h-16 rounded-[24px] bg-red-100 flex items-center justify-center mx-auto shadow-sm">
                                <ShieldAlert className="w-8 h-8 text-red-600" />
                            </div>
                            <div className="text-center space-y-2">
                                <h3 className="text-xl font-black text-gray-900 tracking-tight">Confirm Deletion</h3>
                                <p className="text-sm text-gray-500 leading-relaxed font-medium">
                                    You are about to delete {clearAll ? 'all system data' : `data between ${startDate} and ${endDate}`}. 
                                    This action is permanent and requires authorization.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Admin Password</label>
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-hover:text-red-500 transition-colors">
                                            <Key className="w-4 h-4" />
                                        </div>
                                        <input
                                            type={showPw ? 'text' : 'password'}
                                            value={adminPass}
                                            onChange={e => setAdminPass(e.target.value)}
                                            placeholder="Enter your password..."
                                            className="w-full pl-11 pr-12 py-4 bg-gray-50/50 border border-gray-100 rounded-2xl text-sm focus:bg-white focus:ring-4 focus:ring-red-500/10 focus:border-red-500 transition-all outline-none"
                                        />
                                        <button 
                                            type="button"
                                            onClick={() => setShowPw(!showPw)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
                                        >
                                            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        onClick={() => { setShowClearModal(false); setAdminPass(''); }}
                                        disabled={isClearing}
                                        className="flex-1 px-6 py-4 border border-gray-200 text-gray-700 rounded-2xl text-sm font-bold hover:bg-gray-50 transition-all active:scale-95"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleClearData}
                                        disabled={isClearing || !adminPass}
                                        className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-red-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-red-100 hover:bg-red-700 active:scale-95 transition-all disabled:opacity-50"
                                    >
                                        {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                        Proceed
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
