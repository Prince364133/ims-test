'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Paintbrush2, Building2, Database, Bell, CreditCard, LifeBuoy, Globe, Key, HardDrive, Cloud, GitBranch, ChevronRight, ArrowRight, Users } from 'lucide-react';
import { useSettings } from '@/lib/settings-context';
import clsx from 'clsx';

const CONFIG_TILES = [
    { name: 'Company & Legals', icon: Building2, desc: 'Identity, Address & Compliance', href: '/dashboard/settings/company-legals', color: 'bg-blue-50 text-blue-600' },
    { name: 'Finance', icon: Database, desc: 'Bank & Payouts', href: '/dashboard/settings/finance', color: 'bg-emerald-50 text-emerald-600' },
    { name: 'Billing', icon: CreditCard, desc: 'Plans & Usage', href: '/dashboard/billing', color: 'bg-purple-50 text-purple-600' },
    { name: 'User Management', icon: Users, desc: 'Control Access & Roles', href: '/dashboard/settings/user-management', color: 'bg-amber-50 text-amber-600' },
];

const GLOBAL_CONFIGS = [
    { name: 'AI API Keys', icon: Key, desc: 'OpenAI, Gemini, Claude', status: 'Configured' },
    { name: 'Database Configuration', icon: HardDrive, desc: 'Main System DB', status: 'System Default' },
    { name: 'Storage / Drive', icon: Cloud, desc: 'AWS S3, Google Cloud', status: 'Not Set' },
    { name: 'Integration Credentials', icon: Globe, desc: 'OAuth & Webhooks', status: '2 Connected' },
];

export default function SystemConfigsPage() {
    return (
        <div className="p-8 space-y-12 max-w-7xl mx-auto">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-black text-gray-900">System Configs</h1>
                <p className="text-gray-500 mt-1">Centralized hub for platform-wide preferences and technical infrastructure.</p>
            </div>

            {/* Config Tiles Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {CONFIG_TILES.map((tile) => (
                    <Link 
                        key={tile.name} 
                        href={tile.href}
                        className="group p-6 rounded-[32px] border border-gray-100 bg-white hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300 flex flex-col items-start gap-4 relative overflow-hidden"
                    >
                        <div className={clsx("w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-300", tile.color)}>
                            <tile.icon className="w-7 h-7" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{tile.name}</h3>
                            <p className="text-sm text-gray-500 font-medium">{tile.desc}</p>
                        </div>
                        <div className="mt-4 flex items-center text-xs font-black uppercase tracking-widest text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all">
                            Manage <ChevronRight className="w-4 h-4 ml-1" />
                        </div>
                        
                        {/* Decorative background element */}
                        <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gray-50/50 rounded-full group-hover:bg-indigo-50/50 transition-colors -z-0" />
                    </Link>
                ))}
            </div>

            {/* Global Configs Section */}
            <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">Global Configs</h2>
                        <p className="text-sm text-gray-500 font-medium">shared infrastructure used across multiple applications.</p>
                    </div>
                    <Link 
                        href="/dashboard/settings/global-configs"
                        className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-colors"
                    >
                        View All Global Configs
                    </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {GLOBAL_CONFIGS.map((config) => {
                        const isAi = config.name === 'AI API Keys';
                        const isDb = config.name === 'Database Configuration';
                        const isStorage = config.name === 'Storage / Drive';
                        const isEmail = config.name === 'Integration Credentials';
                        const isClickable = isAi || isDb || isStorage || isEmail;
                        
                        const href = isAi ? '/dashboard/settings/ai' : 
                                     isDb ? '/dashboard/settings/database' : 
                                     isStorage ? '/dashboard/settings/storage' : 
                                     isEmail ? '/dashboard/settings/email' : null;

                        const CardContent = (
                            <div className={clsx(
                                "p-5 rounded-2xl border border-gray-100 bg-gray-50/50 flex flex-col gap-3 h-full transition-all",
                                isClickable && "hover:border-indigo-200 hover:bg-indigo-50/30 group cursor-pointer"
                            )}>
                                <div className="flex items-center justify-between">
                                    <div className="p-2 bg-white rounded-lg shadow-sm border border-gray-100 group-hover:border-indigo-100">
                                        <config.icon className={clsx("w-5 h-5", isClickable ? "text-indigo-600" : "text-gray-400")} />
                                    </div>
                                    <span className={clsx(
                                        "px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider",
                                        config.status === 'Configured' ? "bg-green-100 text-green-700" :
                                        config.status === 'Not Set' ? "bg-red-50 text-red-500" : "bg-blue-100 text-blue-700"
                                    )}>
                                        {config.status}
                                    </span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-900 text-sm flex items-center justify-between">
                                        {config.name}
                                        {isClickable && <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />}
                                    </h4>
                                    <p className="text-[10px] text-gray-500 font-medium">{config.desc}</p>
                                </div>
                            </div>
                        );

                        if (href) {
                            return (
                                <Link key={config.name} href={href}>
                                    {CardContent}
                                </Link>
                            );
                        }

                        return <div key={config.name}>{CardContent}</div>;
                    })}
                </div>
            </div>
        </div>
    );
}
