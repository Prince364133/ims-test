'use client';

import { motion } from 'framer-motion';
import { 
    BookOpen, MessageCircle, Video, LifeBuoy, ExternalLink, 
    Mail, Phone, ChevronRight, Zap, Bug
} from 'lucide-react';
import Link from 'next/link';
import clsx from 'clsx';

const RESOURCES = [
    {
        icon: BookOpen,
        title: 'Documentation',
        desc: 'Step-by-step guides for all IMS modules, APIs, and configuration options.',
        cta: 'Browse Docs',
        href: '/dashboard/docs',
        color: 'indigo',
    },
    {
        icon: Video,
        title: 'Video Tutorials',
        desc: 'Watch walkthroughs for common workflows — from onboarding to payroll.',
        cta: 'Watch Videos',
        href: '#',
        color: 'blue',
    },
    {
        icon: MessageCircle,
        title: 'Community Forum',
        desc: 'Ask questions and share best practices with other IMS administrators.',
        cta: 'Join Forum',
        href: '#',
        color: 'emerald',
    },
    {
        icon: Zap,
        title: 'Release Notes',
        desc: 'Stay up to date with the latest features, bug fixes, and improvements.',
        cta: 'View Changelog',
        href: '#',
        color: 'amber',
    },
];

const FAQ = [
    {
        q: 'How do I enable a new application for my team?',
        a: 'Go to Apps & Settings → App Management, click Enable on the app you want, then choose which modules to turn on.',
    },
    {
        q: 'How do I reset the system to recommended defaults?',
        a: 'In Apps & Settings, click the sparkle icon (Default Mode) in the sidebar and confirm. This resets to the Digital Company starter configuration.',
    },
    {
        q: 'Can I give different module access to different users?',
        a: 'Yes. Go to Settings → Role Management and configure per-role permissions after enabling modules.',
    },
    {
        q: 'How do global configurations work?',
        a: 'Global configs (like AI API keys) are set once in Settings → Global Configs and automatically shared with all apps that need them.',
    },
];

const COLOR_MAP: Record<string, { bg: string; text: string }> = {
    indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-600' },
};

export default function HelpSupportPage() {
    return (
        <div className="p-8 max-w-6xl mx-auto space-y-12">
            {/* Header */}
            <div>
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                        <LifeBuoy className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest text-rose-600">Support Center</span>
                </div>
                <h1 className="text-3xl font-black text-gray-900">Help & Support</h1>
                <p className="text-gray-500 mt-1 font-medium">Everything you need to get the most out of your IMS platform.</p>
            </div>

            {/* Resource Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {RESOURCES.map((item, i) => {
                    const colors = COLOR_MAP[item.color];
                    return (
                        <motion.a
                            key={item.title}
                            href={item.href}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.07 }}
                            className="group p-6 rounded-[28px] border border-gray-100 bg-white hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300 flex flex-col gap-4"
                        >
                            <div className={clsx('w-14 h-14 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300', colors.bg)}>
                                <item.icon className={clsx('w-7 h-7', colors.text)} />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-900">{item.title}</h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">{item.desc}</p>
                            </div>
                            <div className="mt-auto flex items-center text-xs font-black uppercase tracking-wider text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all">
                                {item.cta} <ExternalLink className="w-3 h-3 ml-1.5" />
                            </div>
                        </motion.a>
                    );
                })}
            </div>

            {/* FAQ */}
            <div className="space-y-6">
                <h2 className="text-xl font-black text-gray-900">Frequently Asked Questions</h2>
                <div className="space-y-3">
                    {FAQ.map((item, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.06 }}
                            className="p-6 bg-white rounded-3xl border border-gray-100 hover:border-indigo-100 transition-colors"
                        >
                            <h4 className="font-bold text-gray-900 flex items-start gap-2">
                                <span className="text-indigo-600 font-black">Q.</span>
                                {item.q}
                            </h4>
                            <p className="mt-2 text-sm text-gray-600 font-medium leading-relaxed pl-6">{item.a}</p>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Contact Support */}
            <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-[32px] p-8 text-white shadow-xl shadow-indigo-100">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div>
                        <h2 className="text-2xl font-black">Still need help?</h2>
                        <p className="text-white/80 font-medium mt-1">Our support team typically responds within 2 business hours.</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <a
                            href="mailto:support@ims-platform.com"
                            className="flex items-center gap-2 px-5 py-3 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-2xl text-sm font-bold transition-all"
                        >
                            <Mail className="w-4 h-4" />
                            Email Support
                        </a>
                        <a
                            href="tel:+1-555-IMS-HELP"
                            className="flex items-center gap-2 px-5 py-3 bg-white rounded-2xl text-indigo-700 text-sm font-bold hover:shadow-lg transition-all hover:-translate-y-0.5"
                        >
                            <Phone className="w-4 h-4" />
                            Call Us
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
