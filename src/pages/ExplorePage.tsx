import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { 
  Briefcase, 
  Calendar, 
  Users, 
  ShoppingBag, 
  Sparkles, 
  ArrowRight, 
  Rocket, 
  Heart, 
  ShieldCheck,
  Zap,
  Lock
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function ExplorePage() {
  const [stats, setStats] = useState({
    marketplace: '0 Items',
    freelance: '0 Active Gigs',
    events: '0 Events',
    societies: '80+ Societies' // Societies remains hardcoded as requested "Coming Soon"
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [itemsSnap, freelanceSnap, eventsSnap] = await Promise.all([
          getDocs(collection(db, 'items')),
          getDocs(collection(db, 'freelance')),
          getDocs(collection(db, 'events'))
        ]);

        setStats({
          marketplace: `${itemsSnap.size} Items Listed`,
          freelance: `${freelanceSnap.size} Active Gigs`,
          events: `${eventsSnap.size} Events Upcoming`,
          societies: 'Clubs & Groups'
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      }
    };
    fetchStats();
  }, []);

  const hubs = [
    {
      title: 'Marketplace',
      description: 'Buy, sell, or rent items within your campus securely.',
      icon: <ShoppingBag className="w-8 h-8" />,
      link: '/',
      color: 'bg-indigo-600',
      stats: stats.marketplace,
      tags: ['Books', 'Notes', 'Gadgets']
    },
    {
      title: 'Freelance Hub',
      description: 'Find gigs or offer your skills to other students.',
      icon: <Briefcase className="w-8 h-8" />,
      link: '/freelance',
      color: 'bg-emerald-600',
      stats: stats.freelance,
      tags: ['Design', 'Coding', 'Writing']
    },
    {
      title: 'Events Hub',
      description: 'Stay updated with workshops, fests, and campus activities.',
      icon: <Calendar className="w-8 h-8" />,
      link: '/events',
      color: 'bg-amber-600',
      stats: stats.events,
      tags: ['Workshops', 'Fests', 'Meetups']
    },
    {
      title: 'Societies',
      description: 'Explore and join student clubs and organisations. (Coming Soon)',
      icon: <Users className="w-8 h-8" />,
      link: '/societies',
      color: 'bg-violet-600',
      stats: 'Coming Soon',
      tags: ['Tech', 'Cultural', 'Social'],
      isComingSoon: true
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 pb-24">
      {/* Dynamic Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-indigo-500/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-violet-500/5 rounded-full blur-[100px] translate-y-1/3 -translate-x-1/4" />
      </div>

      <div className="max-w-7xl mx-auto px-8 pt-12 relative z-10">
        {/* Header */}
        <section className="mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center justify-between gap-8"
          >
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-600 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-[0.2em] mb-6 border border-indigo-100">
                <Rocket className="w-4 h-4" />
                <span>Explore the Campus Ecosystem</span>
              </div>
              <h1 className="text-6xl md:text-7xl font-display font-black text-slate-900 mb-6 tracking-tight leading-[0.9]">
                All Hubs <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600 italic font-medium font-sans text-4xl md:text-6xl">One Place.</span>
              </h1>
              <p className="text-slate-500 text-lg font-medium max-w-lg leading-relaxed">
                Connect, earn, and discover everything your university has to offer. From a thriving marketplace to collaborative societies.
              </p>
            </div>

            <div className="hidden lg:grid grid-cols-2 gap-4">
               <div className="w-32 h-32 bg-white rounded-[2rem] shadow-xl shadow-indigo-100 border border-slate-100 flex items-center justify-center -rotate-6">
                  <Zap className="w-12 h-12 text-amber-500 fill-amber-500" />
               </div>
               <div className="w-32 h-32 bg-indigo-600 rounded-[2rem] shadow-xl shadow-indigo-200 flex items-center justify-center rotate-12 translate-y-8">
                  <Sparkles className="w-12 h-12 text-white" />
               </div>
            </div>
          </motion.div>
        </section>

        {/* Hubs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {hubs.map((hub, idx) => (
            <motion.div
              key={hub.title}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
            >
              <Link 
                to={hub.isComingSoon ? '#' : hub.link}
                onClick={(e) => hub.isComingSoon && e.preventDefault()}
                className={cn(
                  "group flex flex-col h-full bg-white rounded-[3rem] border border-slate-100 p-10 hover:shadow-2xl hover:shadow-indigo-100 transition-all duration-500 relative overflow-hidden",
                  hub.isComingSoon && "cursor-default grayscale hover:shadow-none"
                )}
              >
                {/* Decorative background element */}
                <div className={cn(
                  "absolute top-0 right-0 w-64 h-64 opacity-[0.03] -translate-y-1/2 translate-x-1/2 transition-transform duration-700 group-hover:scale-150 group-hover:rotate-12",
                  hub.color
                )} />

                <div className="flex items-start justify-between mb-12">
                  <div className={cn(
                    "w-20 h-20 rounded-[2rem] flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-110 group-hover:-rotate-6 duration-500",
                    hub.color
                  )}>
                    {hub.icon}
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-slate-900">{hub.stats}</div>
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{hub.title} Activity</div>
                  </div>
                </div>

                <div className="flex-1">
                  <h3 className="text-3xl font-black text-slate-900 mb-4 group-hover:text-indigo-600 transition-colors tracking-tight flex items-center gap-3">
                    {hub.title}
                    {hub.isComingSoon && (
                      <span className="text-[10px] bg-slate-900 text-white px-3 py-1 rounded-full uppercase tracking-tighter">Coming Soon</span>
                    )}
                  </h3>
                  <p className="text-slate-500 font-medium text-lg leading-relaxed mb-10 max-w-sm">
                    {hub.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 mb-10">
                  {hub.tags.map(tag => (
                    <span key={tag} className="px-4 py-2 bg-slate-50 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-100">
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-auto">
                   <div className={cn(
                      "flex items-center gap-2 text-xs font-black uppercase tracking-widest",
                      hub.isComingSoon ? "text-slate-300" : "text-indigo-600"
                   )}>
                      {hub.isComingSoon ? (
                        <span className="flex items-center gap-2"><Lock size={16} /> Restricted</span>
                      ) : (
                        <>Enter Hub <ArrowRight size={16} className="group-hover:translate-x-2 transition-transform" /></>
                      )}
                   </div>
                   {!hub.isComingSoon && (
                     <div className="flex -space-x-2.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        {[
                          "https://api.dicebear.com/7.x/avataaars/svg?seed=Leo",
                          "https://api.dicebear.com/7.x/avataaars/svg?seed=Maya",
                          "https://api.dicebear.com/7.x/avataaars/svg?seed=Oliver"
                        ].map((src, i) => (
                          <img 
                            key={i} 
                            src={src} 
                            className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 shadow-sm object-cover flex-shrink-0" 
                            alt="Student Partner"
                            referrerPolicy="no-referrer"
                          />
                        ))}
                     </div>
                   )}
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Feature Cards Bottom */}
        <section className="mt-24 grid grid-cols-1 lg:grid-cols-3 gap-8">
           <div className="bg-slate-950 p-10 rounded-[3rem] text-white">
              <ShieldCheck className="w-10 h-10 text-emerald-400 mb-6" />
              <h4 className="text-xl font-black mb-4 uppercase tracking-tight">Trusted Platform</h4>
              <p className="text-slate-400 text-sm font-medium leading-relaxed">Exclusive to verified university emails. Secure transactions and real community members.</p>
           </div>
           <div className="bg-indigo-600 p-10 rounded-[3rem] text-white shadow-xl shadow-indigo-100">
              <Sparkles className="w-10 h-10 text-amber-300 mb-6" />
              <h4 className="text-xl font-black mb-4 uppercase tracking-tight">AI Powered Suggestions</h4>
              <p className="text-white/80 text-sm font-medium leading-relaxed">Our AI helps you price items competitively based on campus trends and demand.</p>
           </div>
           <div className="bg-white p-10 rounded-[3rem] text-slate-900 border border-slate-100">
              <Heart className="w-10 h-10 text-rose-500 mb-6" />
              <h4 className="text-xl font-black mb-4 uppercase tracking-tight">Made by Students</h4>
              <p className="text-slate-400 text-sm font-medium leading-relaxed font-sans mb-1">Campus Grab is built by students, for students.</p>
              <p className="text-slate-400 text-xs font-medium leading-relaxed">Helping you thrive in campus life by making essentials affordable and accessible.</p>
           </div>
        </section>
      </div>
    </div>
  );
}
