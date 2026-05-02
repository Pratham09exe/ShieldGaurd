/**
 * AIAssistant Component
 * ---------------------
 * A premium AI-powered chatbot interface that acts as a security advisor.
 * It communicates with the backend '/system/ai/chat' endpoint to provide 
 * insights based on system telemetry and security logs.
 */

import React, { useEffect, useState, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  ShieldAlert,
  Zap,
  MessageSquare,
  ChevronRight,
  Terminal,
  Cpu,
  RefreshCw,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import api from './lib/api';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// [Types]
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export default function AIAssistant() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Protocol initialized. I am Sentinel AI. I can analyze telemetry, identify suspicious patterns, or explain security events. How can I assist your audit today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // [Auto-scroll]
  // Ensures the chat window scrolls to the latest message automatically.
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  /**
   * Handles sending a user query to the AI backend.
   * @param queryText Optional text override (for suggested audit buttons).
   */
  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim()) return;

    // Create user message object
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Update UI immediately with user's message
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      // POST query to backend AI endpoint
      const response = await api.post('/system/ai/chat', { query: textToSend });
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('AI Error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: "I've encountered a synchronization error with the neural mesh. Please check your uplink and try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col gap-6 font-sans">
      {/* 
        [Header Section] 
        Displays the model version and AI assistant branding.
      */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-xl">
              <Bot className="w-8 h-8 text-primary" />
            </div>
            AI Threat Assistant
          </h1>
          <p className="text-on-surface-variant mt-1 font-medium">Neural-powered security analysis & mesh orchestration</p>
        </div>
        <div className="flex gap-2">
          <div className="px-4 py-2 bg-surface-container-low rounded-xl flex items-center gap-3 border border-outline-variant/10 shadow-sm">
            <span className="text-[10px] text-outline font-bold uppercase tracking-widest">Model: Sentinel-v4L</span>
          </div>
        </div>
      </div>

      {/* 
        [Main Chat Area] 
        Two-column layout: Chat Interface (left) and Status Widgets (right).
      */}
      <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
        
        {/* [Chat Interface] */}
        <div className="flex-1 bg-surface-container-low rounded-[40px] border border-outline-variant/10 flex flex-col overflow-hidden shadow-2xl shadow-black/5">
          {/* Messages Display (Scrollable) */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-8 no-scrollbar scroll-smooth">
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex gap-4 max-w-[85%]",
                  message.role === 'user' ? "ml-auto flex-row-reverse" : ""
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-lg",
                  message.role === 'assistant' ? "bg-primary text-white" : "bg-white dark:bg-surface-container-high border border-outline-variant/10"
                )}>
                  {message.role === 'assistant' ? <Bot className="w-6 h-6" /> : <User className="w-5 h-5 text-primary" />}
                </div>
                <div className="space-y-1.5">
                  <div className={cn(
                    "p-5 rounded-3xl text-sm leading-relaxed font-medium shadow-sm",
                    message.role === 'assistant'
                      ? "bg-white dark:bg-surface-container-high text-on-surface border border-outline-variant/5 rounded-tl-none"
                      : "bg-primary text-white rounded-tr-none shadow-primary/20"
                  )}>
                    {message.role === 'assistant' ? (
                      <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-surface-container-lowest prose-pre:p-3 prose-pre:rounded-xl">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      message.content
                    )}
                  </div>
                  <p className={cn(
                    "text-[9px] font-bold text-outline uppercase tracking-widest px-2",
                    message.role === 'user' ? "text-right" : ""
                  )}>
                    {message.timestamp}
                  </p>
                </div>
              </motion.div>
            ))}

            {/* Typing Indicator Animation */}
            {isTyping && (
              <div className="flex gap-4 max-w-[80%]">
                <div className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0 shadow-lg">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="bg-white dark:bg-surface-container-high p-5 rounded-3xl rounded-tl-none border border-outline-variant/5 shadow-sm">
                  <div className="flex gap-1.5">
                    <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.2s]" />
                    <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* User Input Input Box */}
          <div className="p-8 bg-surface-container-high/30 border-t border-outline-variant/10 backdrop-blur-sm">
            <div className="relative max-w-4xl mx-auto">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask Sentinel to analyze telemetry or system status..."
                className="w-full pl-6 pr-16 py-5 bg-white dark:bg-surface-container-lowest rounded-2xl border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all text-sm font-medium shadow-inner"
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || isTyping}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-primary text-white rounded-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100 shadow-lg shadow-primary/20"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* 
          [Sidebar Widgets] 
          Provides suggested actions and neural mesh health stats.
        */}
        <div className="w-full lg:w-80 space-y-6 flex flex-col">
          {/* Quick Audit Suggestions */}
          <div className="bg-surface-container-low rounded-[32px] p-6 border border-outline-variant/10 shadow-sm">
            <h3 className="text-lg font-bold mb-5 flex items-center gap-2 text-primary">
              <Sparkles className="w-5 h-5" />
              Suggested Audit
            </h3>
            <div className="space-y-2">
              {[
                "Analyze recent packet intercepts",
                "Verify node firewall integrity",
                "Generate threat audit recap",
                "Check mesh network health"
              ].map((action) => (
                <button
                  key={action}
                  onClick={() => handleSend(action)}
                  disabled={isTyping}
                  className="w-full text-left p-3.5 rounded-2xl bg-surface-container-high/50 hover:bg-primary/10 hover:text-primary transition-all text-xs font-bold border border-transparent hover:border-primary/10 flex items-center justify-between group disabled:opacity-50"
                >
                  <span className="leading-tight">{action}</span>
                  <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all translate-x-[-4px] group-hover:translate-x-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Neural Engine Health Card */}
          <div className="bg-on-surface text-surface p-8 rounded-[32px] shadow-2xl overflow-hidden relative group flex-1">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 blur-3xl rounded-full -mr-16 -mt-16 transition-all group-hover:scale-150" />
            <div className="relative z-10 h-full flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-extrabold tracking-tight mb-2 flex items-center gap-3 capitalize font-sans">
                  <ShieldAlert className="w-6 h-6 text-primary" />
                  Neural Mesh
                </h3>
                <p className="text-xs text-on-surface-variant mb-6 font-medium leading-relaxed">Real-time model synchronization with global intelligence nodes.</p>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-outline">
                      <span>Uplink Confidence</span>
                      <span className="text-primary">92.4%</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: '92.4%' }} className="h-full bg-primary" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-outline">
                      <span>Sync Latency</span>
                      <span className="text-emerald-400">0.2ms</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: '10%' }} className="h-full bg-emerald-500" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-white/5 mt-8">
                <div className="flex items-center gap-3">
                  <RefreshCw className="w-4 h-4 text-primary animate-spin" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-outline">Syncing Definitions...</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
