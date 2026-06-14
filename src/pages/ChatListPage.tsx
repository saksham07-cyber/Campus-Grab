import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Chat } from '../types';
import { Link } from 'react-router-dom';
import { MessageSquare, ChevronRight, Clock, User as UserIcon, ShoppingBag } from 'lucide-react';
import { motion } from 'motion/react';
import { formatTime } from '../lib/date-utils';

export default function ChatListPage({ profile }: { profile: UserProfile | null }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', profile.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newChats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Chat));
      setChats(newChats);
      setLoading(false);
    }, (error) => {
      console.error("Chat list fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [profile]);

  if (loading) return <div className="py-20 text-center">Loading chats...</div>;

  return (
    <div className="flex-1 min-h-screen bg-slate-50/50 pb-24">
      {/* Subtle Page Background Gradient */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-slate-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="max-w-4xl mx-auto pt-12 relative z-10 px-8">
        <section className="relative z-10 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-8 md:p-16 text-white shadow-2xl shadow-indigo-100 mb-12">
          {/* Background Image with Overlay */}
          <div className="absolute inset-0 opacity-20 mix-blend-overlay z-0">
            <img 
              src="https://images.unsplash.com/photo-1541339907198-e08759dfc3f0?auto=format&fit=crop&q=80" 
              alt="Messages" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Floating Animated Elements (Decoration) */}
          <div className="absolute top-0 right-0 p-8 h-full hidden lg:flex flex-col justify-center gap-8 pointer-events-none opacity-40 z-0">
             <motion.div 
               animate={{ y: [0, -20, 0] }}
               transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
               className="w-24 h-24 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 flex items-center justify-center -rotate-12 translate-x-12"
             >
               <MessageSquare className="w-10 h-10 text-white" />
             </motion.div>
             <motion.div 
               animate={{ scale: [1, 1.1, 1] }}
               transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
               className="w-16 h-16 bg-white/20 rounded-[1.25rem] border border-white/20 flex items-center justify-center rotate-6 translate-x-4"
             >
               <ShoppingBag className="w-6 h-6 text-indigo-300" />
             </motion.div>
          </div>

          <div className="relative z-10 max-w-2xl">
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 mb-6"
            >
              <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10">
                <MessageSquare className="w-6 h-6 text-white" />
              </div>
              <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest">Connect Hub</span>
            </motion.div>
            <h2 className="text-5xl md:text-6xl font-display font-black text-white mb-4 tracking-tight">Your <br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white italic font-medium font-sans text-3xl md:text-5xl">Messages.</span></h2>
            <p className="text-slate-400 font-medium text-lg leading-relaxed max-w-sm">Connect with buyers and sellers on campus safely and securely.</p>
          </div>
        </section>

      <div className="max-w-2xl mx-auto relative z-10 pb-24">

      <div className="space-y-4">
        {chats.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-slate-200">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">No messages yet</h3>
            <p className="text-slate-500">Start a conversation from an item page.</p>
          </div>
        ) : (
          chats.map((chat, index) => (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              key={chat.id}
            >
              <Link 
                to={`/chat/${chat.id}`}
                className="flex items-center gap-4 p-4 bg-white rounded-3xl border border-slate-200 hover:shadow-lg hover:shadow-indigo-50 transition-all group"
              >
                <div className="w-14 h-14 bg-indigo-100 rounded-2xl flex items-center justify-center flex-shrink-0">
                  <UserIcon className="w-8 h-8 text-indigo-600" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-bold text-slate-900 truncate">Chat about Item</h4>
                    <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatTime(chat.updatedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 truncate">
                    {chat.lastMessage || "No messages yet. Say hi!"}
                  </p>
                </div>

                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-600 transition-colors" />
              </Link>
            </motion.div>
          ))
        )}
      </div>
    </div>
    </div>
  </div>
);
}
