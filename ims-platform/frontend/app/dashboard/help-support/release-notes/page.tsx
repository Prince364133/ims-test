'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    ChevronLeft, 
    Rocket, 
    ArrowRight, 
    ExternalLink, 
    PlayCircle, 
    BookOpen,
    Sparkles,
    Calendar
} from 'lucide-react';
import axios from '@/lib/api';

interface Feature {
    name: string;
    description: string;
    navLink?: string;
    videoUrl?: string;
    guideUrl?: string;
}

interface ReleaseNote {
    _id: string;
    version: string;
    title: string;
    description: string;
    features: Feature[];
    publishedAt: string;
}

export default function ReleaseNotesPage() {
    const [notes, setNotes] = useState<ReleaseNote[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchNotes = async () => {
            try {
                const res = await axios.get('/release-notes');
                setNotes(res.data);
            } catch (error) {
                console.error('Failed to fetch release notes', error);
            } finally {
                setLoading(false);
            }
        };
        fetchNotes();
    }, []);

    return (
        <div className="max-w-4xl mx-auto pb-20 px-4 pt-10">
            <Link 
                href="/dashboard/help-support"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-8 group"
            >
                <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                Back to Help Center
            </Link>

            <div className="flex items-center gap-4 mb-12">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl shadow-indigo-500/20">
                    <Rocket className="w-8 h-8" />
                </div>
                <div>
                    <h1 className="text-3xl font-black text-gray-900 leading-tight">Release Notes</h1>
                    <p className="text-gray-500 font-medium">Follow our latest updates and features</p>
                </div>
            </div>

            {loading ? (
                <div className="space-y-6">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-64 rounded-3xl bg-gray-50 animate-pulse" />
                    ))}
                </div>
            ) : notes.length === 0 ? (
                <div className="text-center py-20 bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                    <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-gray-900">No updates yet</h3>
                    <p className="text-gray-500">Stay tuned for amazing new features!</p>
                </div>
            ) : (
                <div className="space-y-12">
                    {notes.map((note) => (
                        <div key={note._id} className="relative pl-10 md:pl-0">
                            {/* Vertical Line */}
                            <div className="absolute left-0 md:left-1/2 md:-ml-[1px] top-0 bottom-0 w-0.5 bg-gray-100 hidden md:block" />
                            
                            <div className="relative">
                                {/* Date Badge */}
                                <div className="md:absolute md:left-1/2 md:-translate-x-1/2 top-0 z-10 flex flex-col items-center mb-6 md:mb-0">
                                    <div className="w-3 h-3 rounded-full bg-indigo-600 border-4 border-white ring-4 ring-indigo-50 mb-2 hidden md:block" />
                                    <div className="px-3 py-1 bg-white border border-gray-200 rounded-full text-xs font-bold text-gray-500 shadow-sm flex items-center gap-1.5">
                                        <Calendar className="w-3 h-3" />
                                        {new Date(note.publishedAt || '').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                                    </div>
                                </div>

                                {/* Content Card */}
                                <div className={`md:w-[45%] ${note._id === notes[0]._id ? 'md:mt-4' : ''}`}>
                                    <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow">
                                        <div className="flex items-center gap-2 mb-3">
                                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase tracking-wider rounded">v{note.version}</span>
                                            <h2 className="text-xl font-bold text-gray-900">{note.title}</h2>
                                        </div>
                                        <p className="text-gray-600 text-sm mb-6 leading-relaxed">
                                            {note.description}
                                        </p>

                                        <div className="space-y-4">
                                            {note.features.map((feature, idx) => (
                                                <div key={idx} className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
                                                    <h4 className="font-bold text-gray-900 text-sm mb-1">{feature.name}</h4>
                                                    <p className="text-xs text-gray-500 mb-3">{feature.description}</p>
                                                    <div className="flex flex-wrap gap-2">
                                                        {feature.navLink && (
                                                            <Link href={feature.navLink} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-100 rounded-xl text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition-colors">
                                                                Try it now
                                                                <ArrowRight className="w-3 h-3" />
                                                            </Link>
                                                        )}
                                                        {feature.videoUrl && (
                                                            <a href={feature.videoUrl} target="_blank" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-100 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors">
                                                                <PlayCircle className="w-3 h-3" />
                                                                Watch Demo
                                                            </a>
                                                        )}
                                                        {feature.guideUrl && (
                                                            <a href={feature.guideUrl} target="_blank" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-100 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors">
                                                                <BookOpen className="w-3 h-3" />
                                                                Read Guide
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
