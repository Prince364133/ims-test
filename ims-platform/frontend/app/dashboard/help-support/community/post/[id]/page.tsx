'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { 
    ChevronLeft, 
    MessageSquare, 
    ThumbsUp, 
    Eye, 
    User, 
    Clock, 
    Tag,
    Send,
    Loader2,
    ShieldCheck
} from 'lucide-react';
import axios from '@/lib/api';

interface ForumPost {
    _id: string;
    title: string;
    content: string;
    category: string;
    author: {
        userId: string;
        name: string;
        companyName: string;
        photoUrl?: string;
    };
    viewCount: number;
    replyCount: number;
    upvotes: string[];
    createdAt: string;
}

interface ForumReply {
    _id: string;
    content: string;
    author: {
        name: string;
        companyName: string;
        photoUrl?: string;
    };
    createdAt: string;
    upvotes: string[];
}

export default function PostDetailPage() {
    const { id } = useParams();
    const [post, setPost] = useState<ForumPost | null>(null);
    const [replies, setReplies] = useState<ForumReply[]>([]);
    const [loading, setLoading] = useState(true);
    const [replyText, setReplyText] = useState('');
    const [replyLoading, setReplyLoading] = useState(false);

    useEffect(() => {
        const fetchDetail = async () => {
            try {
                const res = await axios.get(`/community/posts/${id}`);
                setPost(res.data.post);
                setReplies(res.data.replies);
            } catch (error) {
                console.error('Failed to fetch post', error);
            } finally {
                setLoading(false);
            }
        };
        fetchDetail();
    }, [id]);

    const handleReply = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!replyText.trim() || replyLoading) return;
        setReplyLoading(true);
        try {
            const res = await axios.post(`/community/posts/${id}/replies`, { content: replyText });
            setReplies([...replies, res.data]);
            setReplyText('');
        } catch (error) {
            console.error('Failed to reply', error);
        } finally {
            setReplyLoading(false);
        }
    };

    if (loading) return (
        <div className="max-w-4xl mx-auto py-20 px-4">
            <div className="h-64 bg-gray-50 rounded-3xl animate-pulse mb-8" />
            <div className="space-y-4">
                {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-50 rounded-2xl animate-pulse" />)}
            </div>
        </div>
    );

    if (!post) return (
        <div className="max-w-4xl mx-auto py-20 px-4 text-center">
            <h2 className="text-2xl font-black text-gray-900 mb-4">Post not found</h2>
            <Link href="/dashboard/help-support/community" className="text-indigo-600 font-bold hover:underline">Back to Community</Link>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto pb-20 px-4 pt-10">
            <Link 
                href="/dashboard/help-support/community"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-8 group"
            >
                <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                Back to Discussions
            </Link>

            <article className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 mb-8">
                <div className="flex items-center gap-2 mb-6">
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase tracking-wider rounded">{post.category}</span>
                    <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(post.createdAt).toLocaleString()}
                    </span>
                </div>

                <h1 className="text-3xl font-black text-gray-900 mb-6 leading-tight">{post.title}</h1>
                
                <div className="flex items-center gap-4 mb-8 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden">
                        {post.author.photoUrl ? (
                            <img src={post.author.photoUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                            <User className="w-5 h-5 text-indigo-600" />
                        )}
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="font-bold text-gray-900 text-sm">{post.author.name}</h4>
                            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded">Author</span>
                        </div>
                        <p className="text-xs text-gray-500">from {post.author.companyName}</p>
                    </div>
                </div>

                <div className="prose prose-indigo max-w-none text-gray-800 leading-relaxed mb-10">
                    {post.content}
                </div>

                <div className="pt-6 border-t border-gray-50 flex items-center gap-6">
                    <button className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-indigo-600 transition-colors">
                        <ThumbsUp className="w-4 h-4" />
                        {post.upvotes.length} helpful
                    </button>
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-400">
                        <Eye className="w-4 h-4" />
                        {post.viewCount} views
                    </div>
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-400">
                        <MessageSquare className="w-4 h-4" />
                        {post.replyCount} replies
                    </div>
                </div>
            </article>

            {/* Replies Section */}
            <div className="space-y-6 mb-12">
                <h3 className="text-lg font-black text-gray-900 px-2 flex items-center gap-2">
                    Discussion
                    <span className="text-gray-400 text-sm font-medium">({replies.length})</span>
                </h3>
                
                {replies.map((reply) => (
                    <div key={reply._id} className="bg-gray-50/50 rounded-3xl border border-gray-100 shadow-sm p-6 ml-4 md:ml-8 relative">
                        {/* Thread Line */}
                        <div className="absolute -left-4 md:-left-8 top-10 w-4 md:w-8 h-0.5 bg-gray-100" />
                        
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center overflow-hidden">
                                {reply.author.photoUrl ? (
                                    <img src={reply.author.photoUrl} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <User className="w-4 h-4 text-gray-400" />
                                )}
                            </div>
                            <div>
                                <h5 className="font-bold text-gray-900 text-xs">{reply.author.name}</h5>
                                <p className="text-[10px] text-gray-500">{new Date(reply.createdAt).toLocaleString()}</p>
                            </div>
                        </div>
                        <p className="text-gray-700 text-sm leading-relaxed mb-4">{reply.content}</p>
                        <div className="flex items-center gap-4">
                            <button className="text-[10px] font-bold text-gray-400 hover:text-indigo-600 transition-colors">HELPFUL ({reply.upvotes.length})</button>
                            <button className="text-[10px] font-bold text-gray-400 hover:text-indigo-600 transition-colors">REPLY</button>
                        </div>
                    </div>
                ))}
            </div>

            {/* New Reply Form */}
            <form onSubmit={handleReply} className="bg-white rounded-3xl border border-indigo-100 shadow-lg shadow-indigo-500/5 p-6 md:p-8">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
                        <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                        <h4 className="font-black text-gray-900 leading-tight">Post a Reply</h4>
                        <p className="text-[10px] text-gray-500 font-medium uppercase tracking-widest">Share your thoughts or help others</p>
                    </div>
                </div>
                
                <textarea 
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Type your reply here..."
                    rows={4}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-500 transition-all mb-4"
                />
                
                <div className="flex items-center justify-between">
                    <p className="text-[10px] text-gray-400 flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Please follow our community guidelines
                    </p>
                    <button 
                        type="submit"
                        disabled={!replyText.trim() || replyLoading}
                        className="flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                    >
                        {replyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        Post Reply
                    </button>
                </div>
            </form>
        </div>
    );
}
