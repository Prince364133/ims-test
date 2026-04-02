'use client';

import { useState, FormEvent, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Lock, Mail, Loader2, Info, Key, Globe, X } from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import { useSettings } from '../../lib/settings-context';
import { useSearchParams } from 'next/navigation';
import api from '../../lib/api';

function LoginForm() {
    const { login } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { platform } = useSettings();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    // MFA state
    const [mfaRequired, setMfaRequired] = useState(false);
    const [mfaToken, setMfaToken] = useState('');

    // Forgot Password state
    const [showForgotModal, setShowForgotModal] = useState(false);
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotSent, setForgotSent] = useState(false);
    const [forgotNotEligible, setForgotNotEligible] = useState<boolean | null>(null);

    const handleLogin = async (e: FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const result = await login(email, password);
            if (result.mfaRequired) {
                setMfaRequired(true);
                toast.success('Enter your 6-digit authenticator code');
            } else {
                handlePostLoginRedirect(result.company);
            }
        } catch (err: any) {
            if (err.setupToken) {
                toast('Redirecting to complete your workspace setup...', { icon: '⚙️' });
                router.push(`/signup?step=db_config&token=${err.setupToken}`);
                return;
            }
            if (err.onboardingRequired && err.onboardingToken) {
                toast('Redirecting to complete workspace onboarding...', { icon: '🚀' });
                router.push(`/workspace-setup?onboardingToken=${err.onboardingToken}`);
                return;
            }
            
            // Distinguish between response errors and network/connection errors
            const errorMessage = err?.response?.data?.error || err?.message;
            if (!err?.response && (err?.message?.includes('Network Error') || err?.message?.includes('timeout'))) {
                toast.error('Unable to connect to the server. Please check your internet connection or the server status.', { duration: 6000 });
            } else {
                toast.error(errorMessage || 'Login failed. Please check your credentials.');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleMFA = async (e: FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const result = await login(email, password, mfaToken);
            handlePostLoginRedirect(result.company);
        } catch (err: any) {
            toast.error(err?.message || err?.response?.data?.error || 'Invalid MFA code');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async (e: FormEvent) => {
        e.preventDefault();
        setForgotLoading(true);
        setForgotNotEligible(null);
        try {
            // First check if the email belongs to an Admin/Manager
            const eligRes = await api.get(`/api/auth/check-forgot-eligibility?email=${encodeURIComponent(forgotEmail)}`);
            if (!eligRes.data.eligible) {
                setForgotNotEligible(true);
                setForgotLoading(false);
                return;
            }

            // If eligible, send the reset email
            await api.post('/api/auth/forgot-password', { email: forgotEmail });
            setForgotSent(true);
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setForgotLoading(false);
        }
    };

    const closeForgotModal = () => {
        setShowForgotModal(false);
        setForgotSent(false);
        setForgotEmail('');
        setForgotNotEligible(null);
    };

    const handlePostLoginRedirect = (company?: any) => {
        if (company?.name) {
            toast.success(`Welcome back to ${company.name}!`, { icon: '👋', duration: 5000 });
        }
        if (company && !company.databaseConfigured && company.setupToken) {
            router.push(`/signup?step=db_config&token=${company.setupToken}`);
            return;
        }
        if (company && company.isOnboardingComplete === false && company.onboardingToken) {
            router.push(`/workspace-setup?onboardingToken=${company.onboardingToken}`);
            return;
        }
        const returnUrl = searchParams.get('returnUrl');
        api.post('/api/attendance/auto-checkin').catch(() => {});
        router.push(returnUrl ? decodeURIComponent(returnUrl) : '/dashboard');
    };

    return (
        <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-50 via-white to-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background decorative elements */}
            <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/5 rounded-full blur-3xl opacity-50" />
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-primary/5 rounded-full blur-3xl opacity-50" />

            {/* ── Forgot Password Modal ─────────────────────────── */}
            {showForgotModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeForgotModal} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 border border-gray-100">
                        <button
                            title="Close"
                            onClick={closeForgotModal}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors p-1.5 rounded-lg hover:bg-gray-100"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        {!forgotSent ? (
                            <>
                                <div className="text-center mb-6">
                                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 mb-4">
                                        <Key className="w-6 h-6 text-primary" />
                                    </div>
                                    <h3 className="text-xl font-extrabold text-gray-900">Forgot Password?</h3>
                                    <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">
                                        Enter your admin email and we&apos;ll send you a new temporary password.
                                    </p>
                                </div>
                                <form onSubmit={handleForgotPassword} className="space-y-4">
                                    <div className="relative group/input">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within/input:text-primary transition-colors" />
                                        <input
                                            type="email"
                                            value={forgotEmail}
                                            onChange={(e) => setForgotEmail(e.target.value)}
                                            placeholder="admin@company.com"
                                            required
                                            className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-11 pr-4 py-3.5 text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40 focus:bg-white transition-all"
                                        />
                                    </div>

                                    {forgotNotEligible && (
                                        <div className="p-3 bg-red-50 text-red-600 text-xs rounded-lg font-medium">
                                            Self-service password reset is restricted to Admin or Manager accounts. If you are an employee, please contact your administrator.
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={forgotLoading || !forgotEmail}
                                        className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-primary hover:bg-primary-dark transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
                                    >
                                        {forgotLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                                        {forgotLoading ? 'Checking...' : 'Send New Password'}
                                    </button>
                                </form>
                            </>
                        ) : (
                            <div className="text-center py-4">
                                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-50 mb-5">
                                    <span className="text-3xl">✉️</span>
                                </div>
                                <h3 className="text-xl font-extrabold text-gray-900 mb-2">Check Your Email</h3>
                                <p className="text-sm text-gray-500 leading-relaxed max-w-xs mx-auto">
                                    If <strong className="text-gray-700">{forgotEmail}</strong> is registered, a new temporary password has been sent to that address.
                                </p>
                                <button
                                    onClick={closeForgotModal}
                                    className="mt-6 px-6 py-2.5 rounded-xl font-bold text-sm text-primary bg-primary/10 hover:bg-primary/20 transition-colors"
                                >
                                    Back to Login
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="sm:mx-auto sm:w-full sm:max-w-[480px] relative z-10">
                {/* Logo and Header */}
                <div className="text-center mb-10">
                    <div className="inline-flex justify-center mb-6 relative">
                        <div className="absolute inset-0 bg-primary/10 blur-2xl rounded-full scale-150 transform transition-transform duration-500" />
                        {platform?.logo ? (
                            <img
                                src={platform.logo}
                                alt={platform.name}
                                className="w-24 h-24 rounded-[2.5rem] object-contain bg-white shadow-2xl border-4 border-white/50 relative z-10 transition-transform duration-300 hover:scale-105"
                            />
                        ) : (
                            <div className="w-24 h-24 rounded-[2.5rem] bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center shadow-2xl relative z-10 border-4 border-white/50">
                                <span className="text-white font-black text-5xl">{platform?.name?.[0]?.toUpperCase() || 'P'}</span>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <h2 className="text-4xl font-extrabold tracking-tight text-gray-900">
                            {platform?.name || 'IMS Platform'}
                        </h2>
                        <div className="flex items-center justify-center gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                            <p className="text-sm text-gray-500 font-semibold uppercase tracking-widest">
                                {platform?.tagline || 'Intelligent Management System'}
                            </p>
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        </div>
                    </div>
                </div>

                {/* Main Card */}
                <div className="bg-white/70 backdrop-blur-2xl border border-white rounded-[2.5rem] p-8 sm:p-12 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

                    {!mfaRequired ? (
                        <form onSubmit={handleLogin} className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Authentication</label>
                                <div className="space-y-4">
                                    {/* Email */}
                                    <div className="relative group/input">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within/input:text-primary transition-colors" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="jane.doe@company.com"
                                            required
                                            className="w-full bg-gray-50/50 border border-gray-100 rounded-2xl pl-12 pr-4 py-4 text-gray-900 placeholder-gray-400 text-base focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40 focus:bg-white transition-all shadow-sm"
                                        />
                                    </div>

                                    {/* Password */}
                                    <div className="relative group/input">
                                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within/input:text-primary transition-colors" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••"
                                            required
                                            className="w-full bg-gray-50/50 border border-gray-100 rounded-2xl pl-12 pr-12 py-4 text-gray-900 placeholder-gray-400 text-base focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40 focus:bg-white transition-all shadow-sm"
                                        />
                                        <button
                                            type="button"
                                            title={showPassword ? 'Hide password' : 'Show password'}
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary transition-colors p-1"
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>

                                    {/* Forgot Password link */}
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => { setShowForgotModal(true); setForgotEmail(email); }}
                                            className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors hover:underline"
                                        >
                                            Forgot password?
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-4 rounded-2xl font-bold text-lg text-white bg-primary hover:bg-primary-dark transition-all duration-300 active:scale-[0.98] flex items-center justify-center gap-3 shadow-[0_10px_25px_-5px_rgba(var(--primary-rgb),0.3)] hover:shadow-[0_15px_30px_-5px_rgba(var(--primary-rgb),0.4)] disabled:opacity-70 disabled:cursor-not-allowed group"
                            >
                                {loading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Key className="w-5 h-5 transition-transform group-hover:rotate-12" />
                                )}
                                {loading ? 'Securing Session...' : 'Secure Sign In'}
                            </button>

                            <div className="pt-4 flex items-center justify-between text-sm">
                                <div className="h-px flex-1 bg-gray-100" />
                                <span className="px-4 text-gray-400 font-medium whitespace-nowrap">New to {platform?.name || 'IMS'}?</span>
                                <div className="h-px flex-1 bg-gray-100" />
                            </div>

                            <button
                                type="button"
                                onClick={() => router.push('/signup')}
                                className="w-full py-3 rounded-2xl font-bold text-primary hover:bg-primary/5 transition-all duration-200"
                            >
                                Register Workspace Admin
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleMFA} className="space-y-6">
                            <div className="text-center mb-8">
                                <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-primary/10 mb-6 relative">
                                    <div className="absolute inset-0 bg-primary/5 blur-xl rounded-full animate-pulse" />
                                    <Lock className="w-8 h-8 text-primary relative z-10" />
                                </div>
                                <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Security Check</h2>
                                <p className="text-gray-500 text-base mt-2 font-medium px-4 leading-relaxed">Please enter the verification code from your authenticator app</p>
                            </div>
                            <div className="space-y-4">
                                <input
                                    type="text"
                                    value={mfaToken}
                                    onChange={(e) => setMfaToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="000000"
                                    maxLength={6}
                                    required
                                    className="w-full bg-gray-50/50 border border-gray-100 rounded-3xl px-4 py-5 text-gray-900 placeholder-gray-200 text-center text-4xl font-mono tracking-[0.5em] focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40 focus:bg-white transition-all shadow-sm"
                                />
                                <p className="text-xs text-center text-gray-400 font-medium italic">Open your authenticator app to get the code.</p>
                            </div>
                            <button
                                type="submit"
                                disabled={loading || mfaToken.length !== 6}
                                className="w-full py-4 rounded-2xl font-bold text-lg text-white bg-primary hover:bg-primary-dark transition-all duration-300 shadow-[0_10px_25px_-5px_rgba(var(--primary-rgb),0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm Identity'}
                            </button>
                            <button type="button" onClick={() => setMfaRequired(false)} className="w-full text-gray-500 hover:text-primary text-sm font-bold text-center transition-colors">
                                ← Back to credentials
                            </button>
                        </form>
                    )}
                </div>

                {/* Footer */}
                <div className="mt-12 space-y-6">
                    {platform?.address && (
                        <div className="flex flex-col items-center text-center px-4">
                            <div className="flex items-center gap-2 mb-3">
                                <Globe className="w-4 h-4 text-primary" />
                                <span className="text-xs font-black text-gray-900 uppercase tracking-[0.2em]">Contact Us</span>
                            </div>
                            <p className="text-sm text-gray-500 font-medium leading-relaxed max-w-sm">{platform.address}</p>
                            <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold">
                                {platform.email && (
                                    <a href={`mailto:${platform.email}`} className="text-primary hover:text-primary-dark transition-colors flex items-center gap-2">
                                        <Mail className="w-3.5 h-3.5" />
                                        {platform.email}
                                    </a>
                                )}
                                {platform.phone && (
                                    <span className="text-gray-400 flex items-center gap-2">
                                        <Info className="w-3.5 h-3.5" />
                                        {platform.phone}
                                    </span>
                                )}
                            </div>
                        </div>
                    )}
                    <div className="text-center">
                        <p className="text-xs text-gray-400 font-medium">
                            &copy; {new Date().getFullYear()} {platform?.name || 'IMS'}. All rights reserved.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginForm />
        </Suspense>
    );
}
