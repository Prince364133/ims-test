'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { 
    ChevronLeft, 
    Send, 
    Bot, 
    User, 
    MessageCircle, 
    AlertCircle, 
    CheckCircle2,
    LifeBuoy,
    Loader2,
    ClipboardList
} from 'lucide-react';
import axios from '@/lib/api';

interface Message {
    role: 'bot' | 'user';
    content: string;
    timestamp: Date;
}

export default function LiveChatPage() {
    const [messages, setMessages] = useState<Message[]>([
        { 
            role: 'bot', 
            content: "Hello! I'm your IMS AI assistant. How can I help you today? You can ask me about creating content calendars, managing employees, or configuring your workspace.",
            timestamp: new Date()
        }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [showTicketOption, setShowTicketOption] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || loading) return;

        const userMsg: Message = { role: 'user', content: input, timestamp: new Date() };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            // Integrating with existing AI endpoint
            // Currently using /ai/generate-chat as a placeholder or similar
            const res = await axios.post('/ai/chat', { message: input });
            
            const botMsg: Message = { 
                role: 'bot', 
                content: res.data.reply,
                timestamp: new Date() 
            };
            setMessages(prev => [...prev, botMsg]);
            
            // Logic to suggest ticket if certain keywords are met or if help isn't sufficient
            if (messages.length > 5) {
                setShowTicketOption(true);
            }
        } catch (error) {
            setMessages(prev => [...prev, { 
                role: 'bot', 
                content: "I'm having a bit of trouble connecting to my brain right now. If your issue is urgent, please feel free to raise a support ticket.", 
                timestamp: new Date() 
            }]);
            setShowTicketOption(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-[calc(100vh-80px)] max-w-4xl mx-auto flex flex-col p-4 md:p-10">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <Link 
                        href="/dashboard/help-support"
                        className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors mb-4 group"
                    >
                        <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                        Back to Help Center
                    </Link>
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-inner">
                            <Bot className="w-7 h-7" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-gray-900 leading-tight flex items-center gap-2">
                                IMS AI Chat
                                <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
                            </h1>
                            <p className="text-gray-500 text-xs font-medium uppercase tracking-widest">Always Online • Powered by AI</p>
                        </div>
                    </div>
                </div>

                <div className="hidden md:flex items-center gap-3">
                    <Link 
                        href="/dashboard/help-support/tickets"
                        className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-all"
                    >
                        <ClipboardList className="w-4 h-4" />
                        Track Tickets
                    </Link>
                    <Link 
                        href="/dashboard/help-support/tickets/new"
                        className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all"
                    >
                        <LifeBuoy className="w-4 h-4" />
                        Open a Ticket
                    </Link>
                </div>
            </div>

            {/* Chat Container */}
            <div className="flex-1 bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
                {/* Messages Area */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50/50">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`flex gap-3 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                                    msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-orange-600'
                                }`}>
                                    {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                                </div>
                                <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
                                    msg.role === 'user' 
                                    ? 'bg-indigo-600 text-white rounded-tr-none' 
                                    : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none'
                                }`}>
                                    {msg.content}
                                    <div className={`text-[10px] mt-2 opacity-60 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                    {loading && (
                        <div className="flex justify-start">
                            <div className="flex gap-3 items-center text-gray-400">
                                <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center animate-pulse">
                                    <Bot className="w-4 h-4 text-orange-300" />
                                </div>
                                <div className="flex gap-1">
                                    <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                    <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                    <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce" />
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {showTicketOption && !loading && (
                        <div className="flex justify-center py-4">
                            <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 max-w-md text-center">
                                <AlertCircle className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                                <h4 className="text-sm font-bold text-gray-900 mb-1">Still need help?</h4>
                                <p className="text-xs text-gray-600 mb-3">If our AI couldn&apos;t resolve your issue, our human support team can help.</p>
                                <Link 
                                    href="/dashboard/help-support/tickets/new"
                                    className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-all"
                                >
                                    Submit Support Ticket
                                </Link>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input Area */}
                <div className="p-4 bg-white border-t border-gray-100">
                    <div className="relative flex items-center gap-2">
                        <input 
                            type="text"
                            placeholder="Type your message here..."
                            className="flex-1 bg-gray-50 border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:bg-white focus:border-indigo-500 transition-all"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                        />
                        <button 
                            onClick={handleSend}
                            disabled={!input.trim() || loading}
                            className={`p-4 rounded-2xl transition-all ${
                                !input.trim() || loading 
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                                : 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 hover:scale-105 active:scale-95'
                            }`}
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    </div>
                    <p className="text-[10px] text-gray-400 text-center mt-3 font-medium uppercase tracking-widest">
                        Press Enter to send message
                    </p>
                </div>
            </div>
        </div>
    );
}
