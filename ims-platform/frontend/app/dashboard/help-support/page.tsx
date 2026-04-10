'use client';

import { useState } from 'react';
import { 
    Search, Book, LifeBuoy, MessageCircle, FileText, ChevronRight, 
    Magnet, Users, Briefcase, BarChart3, Clock, HelpCircle, 
    Sparkles, ShieldCheck, Zap, Globe, Github, ClipboardList
} from 'lucide-react';
import clsx from 'clsx';
import Link from 'next/link';

const HELP_CATEGORIES = [
    {
        id: 'getting-started',
        title: 'Getting Started',
        description: 'New to IMS? Learn the basics and set up your workspace in minutes.',
        icon: Zap,
        color: 'text-yellow-600',
        bg: 'bg-yellow-50',
        articles: [
            'Creating your first project',
            'Inviting team members',
            'Understanding user roles (RBAC)',
            'Setting up your company profile'
        ]
    },
    {
        id: 'crm-sales',
        title: 'CRM & Sales',
        description: 'Learn how to manage leads, pipelines, and close deals faster.',
        icon: Magnet,
        color: 'text-indigo-600',
        bg: 'bg-indigo-50',
        articles: [
            'Importing leads from CSV',
            'Setting up sales workflows',
            'Managing contracts and e-signatures',
            'Sales forecasting basics'
        ]
    },
    {
        id: 'hr-ops',
        title: 'HR & People',
        description: 'Managing employees, attendance, and recruitment efficiently.',
        icon: Users,
        color: 'text-rose-600',
        bg: 'bg-rose-50',
        articles: [
            'Automating attendance tracking',
            'Running performance reviews',
            'Drafting offer letters',
            'Employee offboarding process'
        ]
    },
    {
        id: 'ai-tools',
        title: 'AI Productivity',
        description: 'Leverage AI for content, meeting notes, and summaries.',
        icon: Sparkles,
        color: 'text-purple-600',
        bg: 'bg-purple-50',
        articles: [
            'Generating a Content Calendar',
            'Corporate vs Personal Branding mode',
            'Using the AI Contract Analyzer',
            'AI-powered meeting transcriptions',
            'Customizing the Chatbot assistant'
        ]
    },
    {
        id: 'finance',
        title: 'Finance & Invoicing',
        description: 'Handling invoices, expenses, and payroll without a headache.',
        icon: BarChart3,
        color: 'text-emerald-600',
        bg: 'bg-emerald-50',
        articles: [
            'Generating automated invoices',
            'Tracking multi-currency expenses',
            'Setting up payroll ledgers',
            'Financial reporting for CEOs'
        ]
    },
    {
        id: 'security',
        title: 'Security & Access',
        description: 'Protecting your data and managing platform permissions.',
        icon: ShieldCheck,
        color: 'text-blue-600',
        bg: 'bg-blue-50',
        articles: [
            'Enabling Two-Factor Authentication',
            'Audit logs and activity tracking',
            'Data export and backup',
            'Managing API keys'
        ]
    }
];

const FAQS = [
    {
        q: "What is IMS and how can it help my business?",
        a: "IMS (Inventory & Management System) is an all-in-one ERP designed for modern teams. It combines CRM, HR, Finance, and AI Productivity tools into a single, unified workspace to eliminate data silos."
    },
    {
        q: "How does the AI Content Calendar work?",
        a: "Our AI analyzes your brand voice, industry, and targets to generate a month-long content strategy including headlines, captions, and visual briefs tailored for different platforms."
    },
    {
        q: "Is my data secure?",
        a: "Absolutely. We use enterprise-grade encryption for all data at rest and in transit. We also support granular Role-Based Access Control (RBAC) so you control exactly who sees what."
    },
    {
        q: "Can I integrate other apps?",
        a: "Yes! IMS supports webhooks and has a public API that allows you to connect with tools like Slack, Google Workspace, and WhatsApp for seamless automation."
    }
];

export default function HelpSupportPage() {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredCategories = searchQuery 
        ? HELP_CATEGORIES.filter(cat => 
            cat.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
            cat.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
            cat.articles.some(a => a.toLowerCase().includes(searchQuery.toLowerCase()))
          )
        : HELP_CATEGORIES;

    return (
        <div className="max-w-6xl mx-auto pb-20 px-4">
            {/* Hero Section */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-800 to-purple-900 border border-white/10 shadow-2xl p-6 md:p-10 mb-10">
                <div className="relative z-10 max-w-2xl">
                    <h1 className="text-3xl md:text-4xl font-black text-white mb-4 leading-tight">
                        How can we help you <br />
                        <span className="text-indigo-200">succeed with IMS?</span>
                    </h1>
                    <p className="text-indigo-100 text-sm mb-6 opacity-90 font-medium">
                        Search our documentation, browse guides, or connect with our support team.
                    </p>
                    
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-300 group-focus-within:text-white transition-colors" />
                        <input 
                            type="text" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search for articles, features, or tutorials..." 
                            className="w-full h-14 bg-white/10 border border-white/20 rounded-2xl pl-12 pr-4 text-white placeholder:text-indigo-200 focus:outline-none focus:ring-2 focus:ring-white/40 focus:bg-white/20 transition-all font-medium backdrop-blur-md"
                        />
                    </div>
                </div>

                {/* Decorative Elements */}
                <div className="absolute top-0 right-0 w-1/3 h-full bg-indigo-500/10 blur-[100px] -z-0"></div>
                <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-purple-500/20 rounded-full blur-[80px] -z-0"></div>
                <HelpCircle className="absolute top-10 right-10 w-48 h-48 text-white/5 -rotate-12 pointer-events-none" />
            </div>

            {/* Quick Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
                <Link href="/dashboard/help-support/chat" className="flex items-center gap-4 p-6 rounded-2xl border border-gray-100 bg-white hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all group">
                    <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <MessageCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900">Live Chat</h3>
                        <p className="text-sm text-gray-500">AI-powered assistant</p>
                    </div>
                </Link>
                <Link href="/dashboard/help-support/release-notes" className="flex items-center gap-4 p-6 rounded-2xl border border-gray-100 bg-white hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all group">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900">Release Notes</h3>
                        <p className="text-sm text-gray-500">View what&apos;s new</p>
                    </div>
                </Link>
                <Link href="/dashboard/help-support/community" className="flex items-center gap-4 p-6 rounded-2xl border border-gray-100 bg-white hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all group">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Globe className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900">Community Forum</h3>
                        <p className="text-sm text-gray-500">Join other IMS users</p>
                    </div>
                </Link>
                <Link href="/dashboard/help-support/tickets" className="flex items-center gap-4 p-6 rounded-2xl border border-gray-100 bg-white hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all group">
                    <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <ClipboardList className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900">Track Tickets</h3>
                        <p className="text-sm text-gray-500">View support requests</p>
                    </div>
                </Link>
            </div>

            {/* Documentation Categories */}
            <div className="mb-20">
                <div className="flex items-center justify-between mb-8 px-2">
                    <div>
                        <h2 className="text-2xl font-black text-gray-900">Explore by Category</h2>
                        <p className="text-gray-500 font-medium">Find specific guides for every module</p>
                    </div>
                    <Link href="/dashboard/help-support/docs" className="text-indigo-600 font-bold text-sm hover:underline flex items-center gap-1">
                        View All Documentation <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredCategories.map((category) => {
                        const Icon = category.icon;
                        return (
                            <div key={category.id} className="group h-full bg-white rounded-3xl border border-gray-100 p-8 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5 transition-all flex flex-col">
                                <div className={clsx("w-16 h-16 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform", category.bg, category.color)}>
                                    <Icon className="w-8 h-8" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">{category.title}</h3>
                                <p className="text-sm text-gray-500 leading-relaxed mb-8 flex-grow">{category.description}</p>
                                
                                <div className="space-y-3 pt-6 border-t border-gray-50">
                                    {category.articles.map(article => (
                                        <button key={article} className="w-full text-left text-sm font-semibold text-gray-600 hover:text-indigo-600 transition-colors flex items-center gap-2 group/item">
                                            <div className="w-1.5 h-1.5 rounded-full bg-gray-300 group-hover/item:bg-indigo-400"></div>
                                            <span className="flex-1">{article}</span>
                                            <ChevronRight className="w-3 h-3 translate-x-0 opacity-0 group-hover/item:translate-x-1 group-hover/item:opacity-100 transition-all" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* FAQ Section */}
            <div className="bg-gray-50 rounded-3xl p-8 md:p-12 mb-20 border border-gray-100">
                <div className="text-center max-w-2xl mx-auto mb-12">
                    <h2 className="text-3xl font-black text-gray-900 mb-4">Frequently Asked Questions</h2>
                    <p className="text-gray-500 font-medium leading-relaxed">
                        Can&apos;t find what you&apos;re looking for? Most common questions are answered here.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                    {FAQS.map((faq, i) => (
                        <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                            <h4 className="text-lg font-bold text-gray-900 mb-3 flex items-start gap-3">
                                <span className="text-indigo-500">Q.</span>
                                {faq.q}
                            </h4>
                            <p className="text-gray-600 leading-relaxed text-sm flex items-start gap-3 pl-1">
                                <span className="text-transparent font-bold">A.</span>
                                {faq.a}
                            </p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Support CTA */}
            <div className="relative rounded-3xl bg-indigo-900 p-8 md:p-16 text-center overflow-hidden">
                <div className="relative z-10">
                    <h2 className="text-3xl font-black text-white mb-4">Still need help?</h2>
                    <p className="text-indigo-100 mb-10 max-w-lg mx-auto font-medium">
                        Our technical support team is available 24/7 to solve your blockers. Reach out to us anytime.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <button className="h-14 bg-white text-indigo-900 hover:bg-indigo-50 px-10 rounded-2xl font-black shadow-xl shadow-white/10 transition-all">
                            Contact Support
                        </button>
                        <button className="flex items-center justify-center gap-2 text-white font-bold px-6 h-14 hover:bg-white/10 rounded-2xl transition-all">
                            <Github className="w-5 h-5" />
                            Visit Github Repo
                        </button>
                    </div>
                </div>
                
                {/* Visual texture */}
                <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.2) 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
            </div>
        </div>
    );
}
