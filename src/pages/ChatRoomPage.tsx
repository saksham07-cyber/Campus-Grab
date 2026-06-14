import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Message } from '../types';
import { Send, ChevronLeft, User as UserIcon, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { formatDate, formatTime } from '../lib/date-utils';

export default function ChatRoomPage({ profile }: { profile: UserProfile | null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;

    const q = query(
      collection(db, 'chats', id, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newMessages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(newMessages);
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }, (error) => {
      console.error("Chat messages fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !id || !newMessage.trim()) return;

    const text = newMessage.trim();
    setNewMessage('');

    try {
      await addDoc(collection(db, 'chats', id, 'messages'), {
        senderUid: profile.uid,
        text,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'chats', id), {
        lastMessage: text,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  if (loading) return <div className="py-20 text-center">Loading messages...</div>;

  return (
    <div className="flex-1 min-h-[calc(100vh-10rem)] relative">
      {/* Subtle Page Background Gradient */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-slate-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="max-w-2xl mx-auto h-[calc(100vh-12rem)] flex flex-col bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xl shadow-slate-200/50 relative z-10">
      {/* Header */}
      <div className="p-4 border-bottom border-slate-100 flex items-center gap-4 bg-slate-50/50">
        <button onClick={() => navigate(-1)} className="p-2 text-slate-400 hover:text-indigo-600 transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
          <UserIcon className="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h4 className="font-bold text-slate-900">Chat</h4>
          <div className="flex items-center gap-1 text-emerald-600 text-[10px] font-bold uppercase">
            <ShieldCheck className="w-3 h-3" />
            Verified Student
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        {messages.map((msg, index) => {
          const isMe = msg.senderUid === profile?.uid;
          return (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              key={msg.id}
              className={cn(
                "flex w-full",
                isMe ? "justify-end" : "justify-start"
              )}
            >
              <div className={cn(
                "max-w-[80%] p-4 rounded-2xl text-sm shadow-sm",
                isMe 
                  ? "bg-indigo-600 text-white rounded-tr-none" 
                  : "bg-slate-100 text-slate-900 rounded-tl-none"
              )}>
                {msg.text}
                <div className={cn(
                  "text-[10px] mt-1 opacity-50",
                  isMe ? "text-right" : "text-left"
                )}>
                  {formatTime(msg.createdAt)}
                </div>
              </div>
            </motion.div>
          );
        })}
        <div ref={scrollRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSendMessage} className="p-4 bg-slate-50 border-t border-slate-100">
        <div className="flex gap-2">
          <input 
            type="text"
            placeholder="Type a message..."
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            className="flex-1 bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
          <button 
            type="submit"
            className="p-3 bg-indigo-600 text-white rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            <Send className="w-6 h-6" />
          </button>
        </div>
      </form>
    </div>
    </div>
  );
}
