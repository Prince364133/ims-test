'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    ChevronLeft, 
    Globe, 
    Search, 
    MessageSquare, 
    ThumbsUp, 
    Eye, 
    MoreHorizontal,
    Plus,
    User,
    Clock,
    Tag,
    Lock,
    Pin
} from 'lucide-react';
import axios from '@/lib/api';

interface ForumPost {
    _id: string;
    title: string;
    content: string;
    category: string;
    author: {
        name: string;
        companyName: string;
        photoUrl?: string;
    };
    viewCount: number;
    replyCount: number;
    upvotes: string[];
    isPinned: boolean;
    isLocked: boolean;
    createdAt: string;
}

export default function CommunityPage() {
    const [posts, setPosts] = useState<ForumPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [category, setCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');

    // Inline post creation state
    const [isCreating, setIsCreating] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newContent, setNewContent] = useState('');
    const [newCategory, setNewCategory] = useState('general');
    const [submitLoading, setSubmitLoading] = useState(false);

    const categories = [
        { id: 'all', label: 'All Discussion' },
        { id: 'general', label: 'General' },
        { id: 'help', label: 'Ask for Help' },
        { id: 'feature_request', label: 'Proposals' },
        { id: 'technical', label: 'Technical' },
        { id: 'showcase', label: 'Showcase' },
    ];

    useEffect(() => {
        const fetchPosts = async () => {
            setLoading(true);
            try {
                const params: any = {};
                if (category !== 'all') params.category = category;
                if (searchQuery) params.search = searchQuery;
                
                const res = await axios.get('/community/posts', { params });
                setPosts(res.data);
            } catch (error) {
                console.error('Failed to fetch posts', error);
            } finally {
                setLoading(false);
            }
        };
        const timer = setTimeout(fetchPosts, searchQuery ? 500 : 0);
        return () => clearTimeout(timer);
    }, [category, searchQuery]);

    const handleLike = async (e: React.MouseEvent, postId: string) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            const res = await axios.post(`/api/community/posts/${postId}/like`);
            setPosts(posts.map(p => p._id === postId ? res.data : p));
        } catch (error) {
            console.error('Failed to like post:', error);
        }
    };

    const handleCreatePost = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim()) return;
        setSubmitLoading(true);
        try {
            const res = await axios.post('/api/community/posts', {
                title: newTitle,
                content: newContent || '',
                category: newCategory
            });
            setPosts([res.data, ...posts]);
            setNewTitle('');
            setNewContent('');
            setIsCreating(false);
        } catch (error) {
            console.error('Failed to create post', error);
        } finally {
            setSubmitLoading(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto pb-20 px-4 pt-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                <div>
                    <Link 
                        href="/dashboard/help-support"
                        className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-4 group"
                    >
                        <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                        Back to Help Center
                    </Link>
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Globe className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-gray-900 leading-tight">IMS Community</h1>
                            <p className="text-gray-500 text-sm font-medium">Connect, share and learn from other users</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                {/* Sidebar Navigation */}
                <div className="lg:col-span-1 space-y-2">
                    <div className="relative mb-6">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input 
                            type="text"
                            placeholder="Search discussions..."
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-3 mb-2">Categories</div>
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => setCategory(cat.id)}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                                category === cat.id 
                                ? 'bg-indigo-50 text-indigo-700' 
                                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                        >
                            <Tag className={`w-4 h-4 ${category === cat.id ? 'text-indigo-600' : 'text-gray-400'}`} />
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Main Feed */}
                <div className="lg:col-span-3 space-y-4">
                    {/* Reddit-style inline compose */}
                    {(isCreating || newTitle.length > 0) && (
                        <div className="p-4 bg-white border border-indigo-100 rounded-3xl shadow-sm mb-6 transition-all ring-4 ring-indigo-50/50">
                            <form onSubmit={handleCreatePost} className="space-y-4">
                                <div className="flex gap-4">
                                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                                        <User className="w-5 h-5 text-indigo-600" />
                                    </div>
                                    <div className="flex-1 space-y-3 pt-1">
                                        <input 
                                            autoFocus
                                            type="text" 
                                            placeholder="Title your post" 
                                            className="w-full text-lg font-bold px-0 py-1 border-b-2 border-transparent focus:border-indigo-500 bg-transparent focus:outline-none transition-colors placeholder:text-gray-300 placeholder:font-bold"
                                            value={newTitle}
                                            onChange={(e) => setNewTitle(e.target.value)}
                                        />
                                        <textarea 
                                            placeholder="Add a description... (optional)" 
                                            className="w-full px-4 py-4 bg-gray-50/50 border border-gray-100 rounded-3xl focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 transition-all min-h-[120px] text-sm resize-none"
                                            value={newContent}
                                            onChange={(e) => setNewContent(e.target.value)}
                                        />
                                        <div className="flex items-center justify-between pt-2">
                                            <select 
                                                className="px-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                                value={newCategory}
                                                onChange={(e) => setNewCategory(e.target.value)}
                                            >
                                                {categories.filter(c => c.id !== 'all').map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                                                ))}
                                            </select>
                                            
                                            <div className="flex items-center gap-3">
                                                <button 
                                                    type="button"
                                                    onClick={() => { setIsCreating(false); setNewTitle(''); setNewContent(''); }}
                                                    className="px-5 py-2.5 text-sm font-bold text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-all"
                                                >
                                                    Cancel
                                                </button>
                                                <button 
                                                    type="submit"
                                                    disabled={!newTitle.trim() || submitLoading}
                                                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-black rounded-xl transition-all shadow-md shadow-indigo-500/20 active:scale-95"
                                                >
                                                    {submitLoading ? 'Posting...' : 'Post'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    )}
                    
                    {!isCreating && newTitle.length === 0 && (
                        <div 
                            className="p-4 bg-white border border-gray-100 rounded-3xl shadow-sm mb-6 flex items-center gap-4 hover:border-gray-200 hover:shadow-md cursor-text transition-all group" 
                            onClick={() => setIsCreating(true)}
                        >
                             <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-50 transition-colors">
                                <User className="w-5 h-5 text-gray-400 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <div className="flex-1 px-5 py-3 bg-gray-50/50 group-hover:bg-gray-50 border border-transparent rounded-2xl text-gray-400 font-semibold transition-all">
                                Create Post...
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="h-32 rounded-2xl bg-gray-50 animate-pulse" />
                            ))}
                        </div>
                    ) : posts.length === 0 ? (
                        <div className="text-center py-20 bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                            <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                            <h3 className="text-lg font-bold text-gray-900">No discussions found</h3>
                            <p className="text-gray-500">Be the first to start a conversation!</p>
                        </div>
                    ) : (
                        posts.map((post) => (
                            <div key={post._id} className="group p-5 bg-white border border-gray-100 rounded-2xl hover:border-indigo-100 hover:shadow-xl hover:shadow-indigo-500/5 transition-all">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            {post.isPinned && <Pin className="w-3 h-3 text-orange-500 fill-orange-500" />}
                                            {post.isLocked && <Lock className="w-3 h-3 text-gray-400" />}
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] font-black uppercase tracking-wider rounded">{post.category}</span>
                                            <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {new Date(post.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <Link href={`/dashboard/help-support/community/post/${post._id}`}>
                                            <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors mb-2">{post.title}</h3>
                                        </Link>
                                        <div className="flex items-center gap-3">
                                            <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden">
                                                {post.author.photoUrl ? (
                                                    <img src={post.author.photoUrl} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <User className="w-3 h-3 text-indigo-600" />
                                                )}
                                            </div>
                                            <span className="text-xs font-bold text-gray-700">{post.author.name}</span>
                                            <span className="text-xs text-gray-400">from {post.author.companyName}</span>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-4 text-gray-400">
                                        <Link href={`/dashboard/help-support/community/post/${post._id}`} className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50 hover:bg-gray-100 hover:text-indigo-600 min-w-[50px] transition-colors">
                                            <MessageSquare className="w-4 h-4" />
                                            <span className="text-xs font-black text-gray-900">{post.replyCount}</span>
                                        </Link>
                                        <button 
                                            onClick={(e) => handleLike(e, post._id)}
                                            className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50 hover:bg-indigo-50 hover:text-indigo-600 min-w-[50px] transition-colors active:scale-95"
                                        >
                                            <ThumbsUp className="w-4 h-4" />
                                            <span className="text-xs font-black text-gray-900">{post.upvotes?.length || 0}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
