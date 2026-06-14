import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Item, UserProfile } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { Search, Filter, MapPin, Tag, Clock, Star, Package, Sparkles, Zap, ShoppingBag, User as UserIcon, ArrowRight, TrendingUp, ShieldCheck, Briefcase, Users, MessageSquare, PlusCircle, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDate } from '../lib/date-utils';
import { cn } from '../lib/utils';

export default function HomePage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [type, setType] = useState<'all' | 'sale' | 'rent'>('all');
  const [studentTypeFilter, setStudentTypeFilter] = useState<'all' | 'day-scholar' | 'hosteller'>('all');
  const [conditionFilter, setConditionFilter] = useState<'all' | 'New' | 'Excellent' | 'Good' | 'Fair'>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [showOnlyMyItems, setShowOnlyMyItems] = useState(false);

  const categories = ['All', 'Notes', 'Gadgets', 'Cycles', 'Furniture', 'Essentials', 'Fashion', 'Sports', 'Other'];
  const locations = ['All', 'Hostel', 'Off-campus', 'Library', 'Canteen', 'Academic Block'];

  useEffect(() => {
    let q = query(collection(db, 'items'), orderBy('createdAt', 'desc'));
    
    if (category !== 'All') {
      q = query(q, where('category', '==', category));
    }
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newItems = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
      setItems(newItems);
    }, (error) => {
      console.error("Home items fetch error:", error);
      // Even if it fails, stop loading
    });

    return () => unsubscribe();
  }, [category]);

  const filteredItems = items.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase()) || 
                         item.description.toLowerCase().includes(search.toLowerCase());
    const matchesType = type === 'all' || item.type === type;
    const matchesStudentType = studentTypeFilter === 'all' || item.sellerStudentType === studentTypeFilter;
    const matchesCondition = conditionFilter === 'all' || item.condition === conditionFilter;
    const matchesLocation = locationFilter === 'All' || item.location === locationFilter;
    const matchesMinPrice = minPrice === '' || item.price >= Number(minPrice);
    const matchesMaxPrice = maxPrice === '' || item.price <= Number(maxPrice);
    const matchesMyItems = !showOnlyMyItems || item.sellerUid === profile?.uid;
    const isAvailable = item.status === 'available';
    
    return matchesSearch && matchesType && matchesStudentType && matchesCondition && matchesLocation && matchesMinPrice && matchesMaxPrice && matchesMyItems && isAvailable;
  });

  const startChat = async (item: Item, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!profile) {
      alert("Please login to chat with the seller.");
      return;
    }
    
    if (profile.uid === item.sellerUid) {
      alert("This is your own listing!");
      return;
    }

    try {
      const chatsRef = collection(db, 'chats');
      const q = query(
        chatsRef, 
        where('participants', 'array-contains', profile.uid),
        where('itemId', '==', item.id)
      );
      
      const existingSnap = await getDocs(q);
      
      let chatId = '';
      if (!existingSnap.empty) {
        chatId = existingSnap.docs[0].id;
      } else {
        const newChat = {
          participants: [profile.uid, item.sellerUid],
          itemId: item.id,
          itemTitle: item.title,
          lastMessage: '',
          updatedAt: serverTimestamp(),
          createdAt: serverTimestamp()
        };
        const docRef = await addDoc(chatsRef, newChat);
        chatId = docRef.id;
      }
      
      navigate(`/chat/${chatId}`);
    } catch (error) {
      console.error("Error starting chat:", error);
    }
  };

  return (
    <div className="space-y-8 min-h-screen bg-slate-50/50 pb-24">
      {/* Subtle Page Background Gradient */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-violet-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
      </div>

      {/* Hero / Banner Area */}
      <section className="relative z-10 overflow-hidden rounded-[2.5rem] bg-slate-900 text-white shadow-2xl border border-white/5 min-h-[600px] flex flex-col justify-center">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://images.unsplash.com/photo-1492538368677-f6e0afe31dcc?q=80&w=2670&auto=format&fit=crop" 
            alt="University Campus" 
            className="w-full h-full object-cover opacity-70"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/40 to-transparent" />
        </div>

        <div className="relative z-10 p-8 md:p-16 flex flex-col h-full justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-8 space-y-10">
              {/* Branding and Text */}
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <h2 className="text-7xl md:text-9xl font-display font-black tracking-tight leading-[0.8] mb-2">
                  Campus <span className="text-amber-400 italic font-medium font-sans">Grab</span>
                </h2>
                <div className="space-y-4">
                  <h3 className="text-3xl md:text-4xl font-black tracking-tight">
                    <span className="text-amber-400">Apna</span> Campus. <span className="text-amber-400">Apni</span> Deals.
                  </h3>
                  <p className="text-white/90 font-medium text-lg max-w-lg leading-relaxed">
                    Buy, Sell, Rent or Exchange – Everything within your campus.
                  </p>
                </div>
              </motion.div>

              {/* Enhanced Search Bar - Perfectly matches reference */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="flex items-center bg-white rounded-[1.5rem] p-1.5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] max-w-3xl"
              >
                <div className="flex-1 flex items-center px-6 gap-4">
                  <Search className="w-6 h-6 text-slate-400" />
                  <input 
                    type="text"
                    placeholder="Search notes, cycles, gadgets, furniture..."
                    className="w-full h-16 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none font-bold text-xl"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <button 
                  onClick={() => {}}
                  className="px-14 py-5 bg-[#5831f7] text-white rounded-[1rem] font-black uppercase tracking-widest text-sm hover:bg-[#4828cc] transition-all shadow-xl active:scale-95"
                >
                  Search
                </button>
              </motion.div>

              {/* Badges/Features at Bottom of Banner Area */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="flex flex-wrap gap-10"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
                    <ShieldCheck size={16} className="text-white" />
                  </div>
                  <span className="text-[13px] font-black uppercase tracking-[0.15em] text-white/90">Verified Students Only</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 bg-[#5831f7] rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                    <MapPin size={16} className="text-white" />
                  </div>
                  <span className="text-[13px] font-black uppercase tracking-[0.15em] text-white/90">Nearby & Local</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
                    <ShieldCheck size={16} className="text-white" />
                  </div>
                  <span className="text-[13px] font-black uppercase tracking-[0.15em] text-white/90">Safe & Trusted</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 bg-amber-500 rounded-lg flex items-center justify-center shadow-lg shadow-amber-500/20">
                    <Tag size={16} className="text-white" />
                  </div>
                  <span className="text-[13px] font-black uppercase tracking-[0.15em] text-white/90">Best Student Deals</span>
                </div>
              </motion.div>
            </div>

            {/* Visual Elements on the Right */}
            <div className="hidden lg:flex lg:col-span-4 flex-col gap-8 items-end relative min-h-[450px]">
              {/* Profile/Campus Corner - Top Right */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute top-0 right-0 flex items-center gap-5 bg-black/40 p-2.5 rounded-3xl border border-white/10 backdrop-blur-3xl"
              >
                <div className="flex flex-col items-end max-w-[200px]">
                  <span className="text-[12px] font-black text-white leading-tight text-right truncate w-full">
                    {profile?.college ? profile.college.replace(/\s*\(.*\)/, '') : 'JSS Academy of'}
                  </span>
                  <span className="text-[10px] font-bold text-white/50 text-right truncate w-full">
                    {profile?.college ? 'Technical Campus' : 'Technical Education'}
                  </span>
                </div>
                <div className="w-16 h-16 bg-amber-400 rounded-2xl flex items-center justify-center border-2 border-white/20 overflow-hidden shadow-[0_15px_35px_-10px_rgba(0,0,0,0.5)]">
                   <img 
                    src={profile?.photoURL || "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"} 
                    className="w-full h-full object-cover" 
                    alt="User profile"
                  />
                </div>
              </motion.div>

              {/* Neon Sign Board - Floating in Center Right */}
              <div className="mt-28 space-y-10 flex flex-col items-end">
                <motion.div 
                  initial={{ opacity: 0, rotate: 5, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  transition={{ delay: 0.3 }}
                  className="p-12 border-[8px] border-[#5831f7]/20 rounded-[4rem] bg-black/50 backdrop-blur-3xl shadow-[0_0_100px_-15px_rgba(88,49,247,0.4)] relative group border-double"
                >
                  <div className="space-y-2">
                    <h4 className="text-5xl font-display font-black text-white/95 leading-[1.1] tracking-tighter">
                      STUDENTS <br />
                      <span className="text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.8)]">HELPING</span> <br />
                      STUDENTS
                    </h4>
                  </div>
                  <div className="absolute -bottom-6 right-10 text-pink-500 scale-[2] animate-pulse">
                    <Star size={24} fill="currentColor" className="drop-shadow-[0_0_15px_rgba(236,72,153,1)]" />
                  </div>
                </motion.div>

                {/* Yellow Post-it Note */}
                <motion.div
                  initial={{ opacity: 0, y: 30, rotate: -3 }}
                  animate={{ opacity: 1, y: 0, rotate: -4 }}
                  transition={{ delay: 0.5 }}
                  className="bg-amber-100 p-10 rounded shadow-2xl w-64 -mr-10 border-l-[10px] border-amber-300 transform-gpu hover:rotate-0 transition-transform duration-500"
                >
                  <div className="w-4 h-4 bg-slate-400/40 rounded-full mx-auto mb-8 shadow-inner" />
                  <p className="text-3xl font-handwriting text-slate-800 leading-[1.1] font-bold">
                    Good <br /> Deals. <br /> Great <br /> People.
                  </p>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid & Sidebars Layout */}
      <div className="max-w-7xl mx-auto px-4 md:px-0 grid grid-cols-1 xl:grid-cols-12 gap-8 relative z-10">
        
        {/* Left/Middle: Categories & Products */}
        <div className="xl:col-span-9 space-y-8">
          
          {/* Circular Category Icons */}
          <section className="bg-white p-4 rounded-[2.5rem] border border-slate-100 shadow-sm overflow-x-auto no-scrollbar">
            <div className="flex items-center justify-between min-w-max gap-8 px-4">
              {[
                { label: 'All', icon: <Filter size={20} />, color: 'bg-indigo-600 text-white' },
                { label: 'Notes', icon: <Briefcase size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Gadgets', icon: <Zap size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Cycles', icon: <ArrowRight size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Furniture', icon: <Package size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Essentials', icon: <ShieldCheck size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Fashion', icon: <Tag size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Sports', icon: <Star size={20} />, color: 'bg-slate-50 text-slate-400' },
                { label: 'Other', icon: <Filter size={20} />, color: 'bg-slate-50 text-slate-400' },
              ].map((cat) => (
                <button 
                  key={cat.label}
                  onClick={() => setCategory(cat.label)}
                  className="flex flex-col items-center gap-3 group"
                >
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center transition-all group-hover:scale-110 group-hover:rotate-6",
                    category === cat.label 
                      ? "bg-indigo-600 text-white shadow-xl shadow-indigo-100" 
                      : cat.color
                  )}>
                    {cat.icon}
                  </div>
                  <span className={cn(
                    "text-[11px] font-black uppercase tracking-widest",
                    category === cat.label ? "text-indigo-600" : "text-slate-400"
                  )}>
                    {cat.label}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Quick Hubs Grid */}
          <section className="grid grid-cols-1 gap-6">
             <Link to="/freelance" className="group p-6 bg-white rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                   <Briefcase size={64} className="-rotate-12" />
                </div>
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-4 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                   <Briefcase size={24} />
                </div>
                <h4 className="text-lg font-black text-slate-900 group-hover:text-indigo-600 transition-colors">Freelance Hub</h4>
                <p className="text-xs font-medium text-slate-400 mb-4 leading-relaxed">Turn your campus skills into earnings.</p>
                <div className="flex items-center gap-2 text-[10px] font-black text-indigo-600 uppercase tracking-widest">
                   Join Gig Economy <ArrowRight size={12} />
                </div>
             </Link>
          </section>

          {/* Trending Header */}
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-black text-slate-900 flex items-center gap-3">
              <div className="w-1.5 h-6 bg-indigo-600 rounded-full" />
              Trending in Your Campus 🔥
            </h3>
            <button className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline">View all</button>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredItems.map((item, index) => (
                <motion.div
                  layout
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <ItemCard 
                    item={item} 
                    profile={profile}
                    onChat={(e) => startChat(item, e)} 
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Community Bar */}
          <section className="bg-indigo-50 border border-indigo-100 rounded-[2.5rem] p-8 flex items-center justify-between gap-8 group">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center shadow-xl group-hover:rotate-12 transition-transform border border-indigo-100">
                <Users size={32} className="text-indigo-600" />
              </div>
              <div>
                <h4 className="text-xl font-black text-indigo-900">Students. Community. Grab.</h4>
                <p className="text-indigo-600/60 font-medium">A place where every student finds what they need and what they love. Capitalize on opportunities.</p>
              </div>
            </div>
            <button className="px-8 py-4 bg-white text-indigo-600 border border-indigo-200 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-50 transition-all flex items-center gap-3 shadow-md active:scale-95">
              Join Our Community
              <Users className="w-4 h-4" />
            </button>
          </section>
        </div>

        {/* Right Sidebar: Quick Actions & Trust */}
        <div className="xl:col-span-3 space-y-8">
           {/* Tabbed Filters */}
           <div className="bg-white p-2 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
              <div className="flex bg-slate-50 p-1 rounded-xl">
                 <button onClick={() => setType('all')} className={cn("px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all", type === 'all' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}>All</button>
                 <button onClick={() => setType('sale')} className={cn("px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all", type === 'sale' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}>Buy</button>
                 <button onClick={() => setType('rent')} className={cn("px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all", type === 'rent' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}>Rent</button>
              </div>
              <button 
                onClick={() => setShowFilters(!showFilters)}
                className={cn(
                  "p-3 rounded-xl transition-all border",
                  showFilters ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100" : "text-slate-400 hover:bg-slate-50 border-slate-200"
                )}
              >
                <Filter size={18} />
              </button>
           </div>

           <AnimatePresence>
             {showFilters && (
               <motion.div
                 initial={{ opacity: 0, height: 0 }}
                 animate={{ opacity: 1, height: 'auto' }}
                 exit={{ opacity: 0, height: 0 }}
                 className="overflow-hidden bg-white rounded-[2rem] border border-slate-100 shadow-sm p-6 space-y-6"
               >
                 <div className="space-y-3">
                   <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Price Range</h5>
                   <div className="flex gap-4 items-center">
                     <div className="relative flex-1">
                       <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Min</span>
                       <input 
                         type="number" 
                         placeholder="0"
                         value={minPrice}
                         onChange={(e) => setMinPrice(e.target.value)}
                         className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2 pl-10 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                       />
                     </div>
                     <div className="relative flex-1">
                       <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Max</span>
                       <input 
                         type="number" 
                         placeholder="Any"
                         value={maxPrice}
                         onChange={(e) => setMaxPrice(e.target.value)}
                         className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2 pl-10 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                       />
                     </div>
                   </div>
                 </div>

                 <div className="space-y-3">
                   <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Item Condition</h5>
                   <div className="flex flex-wrap gap-2">
                     {['all', 'New', 'Excellent', 'Good', 'Fair'].map((cond) => (
                       <button
                         key={cond}
                         onClick={() => setConditionFilter(cond as any)}
                         className={cn(
                           "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                           conditionFilter === cond 
                             ? "bg-indigo-50 text-indigo-600 border border-indigo-200" 
                             : "bg-slate-50 text-slate-400 border border-slate-100 hover:bg-slate-100"
                         )}
                       >
                         {cond}
                       </button>
                     ))}
                   </div>
                 </div>

                 <div className="space-y-3">
                   <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Seller Type</h5>
                   <div className="grid grid-cols-2 gap-2">
                     {[
                       { id: 'all', label: 'All Students' },
                       { id: 'hosteller', label: 'Hostellers' },
                       { id: 'day-scholar', label: 'Day Scholars' }
                     ].map((t) => (
                       <button
                         key={t.id}
                         onClick={() => setStudentTypeFilter(t.id as any)}
                         className={cn(
                           "px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all text-center border",
                           studentTypeFilter === t.id 
                             ? "bg-indigo-50 text-indigo-600 border-indigo-200" 
                             : "bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100"
                         )}
                       >
                         {t.label}
                       </button>
                     ))}
                   </div>
                 </div>

                 <button 
                   onClick={() => {
                     setCategory('All');
                     setType('all');
                     setStudentTypeFilter('all');
                     setConditionFilter('all');
                     setMinPrice('');
                     setMaxPrice('');
                     setLocationFilter('All');
                   }}
                   className="w-full py-2 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase tracking-[0.2em] hover:bg-slate-800 transition-all"
                 >
                   Reset All Filters
                 </button>
               </motion.div>
             )}
           </AnimatePresence>

           {/* Quick Actions */}
           <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-6 space-y-4">
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Quick Actions</h4>
              <QuickAction to="/sell" icon={<PlusCircle size={18} className="text-indigo-600" />} title="Sell an Item" subtitle="List your item in 2 minutes" />
              <QuickAction to="/explore" icon={<MapPin size={18} className="text-amber-600" />} title="Find Nearby Deals" subtitle="See items near your hostel" />
              <QuickAction to="/freelance" icon={<MessageSquare size={18} className="text-violet-600" />} title="Need Something?" subtitle="Post a request for free" />
           </div>

           {/* Trust Card */}
           <div className="bg-emerald-50 rounded-[2rem] border border-emerald-100 p-8 space-y-6">
              <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-xl shadow-emerald-200">
                <ShieldCheck size={32} className="text-emerald-500" />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-black text-emerald-900">100% Campus Safe</h4>
                <p className="text-[11px] font-bold text-emerald-600 leading-normal">We verify every student on the platform. You focus on finding great deals.</p>
              </div>
              <div className="flex items-center gap-3">
                 <div className="flex -space-x-3">
                    {[1,2,3,4].map(i => (
                      <img key={i} src={`https://api.dicebear.com/7.x/avataaars/svg?seed=user${i}`} className="w-8 h-8 rounded-full border-2 border-white" />
                    ))}
                 </div>
                 <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">+2.5k Students trust us</span>
              </div>
           </div>

           {/* Spotlight Card */}
           <div className="bg-gradient-to-br from-indigo-900 to-indigo-950 rounded-[2.5rem] p-8 text-white relative overflow-hidden group">
              <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl" />
              <Zap size={24} className="text-amber-400 mb-4 fill-amber-400" />
              <h4 className="text-xl font-black mb-2">Campus Spotlight</h4>
              <p className="text-[11px] font-medium text-slate-400 mb-6 leading-relaxed">Check out today's top picks handpicked for you!</p>
              <button className="w-full py-4 bg-white text-slate-900 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-100 transition-all">Explore Now</button>
           </div>
        </div>
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center py-20">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="w-10 h-10 text-slate-300" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">No items found</h3>
          <p className="text-slate-500">Try adjusting your search or filters.</p>
        </div>
      )}
      {/* Footer Branding */}
      <footer className="relative z-10 pt-16 pb-8 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100 mb-2">
            <ShoppingBag className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tighter">CampusGrab</h2>
          <p className="text-slate-500 text-sm max-w-xs mx-auto">
            The trusted marketplace for university students. Buy, sell, and rent within your campus community.
          </p>
          <div className="flex gap-6 mt-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Verified Students</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Secure Payments</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Campus Only</span>
          </div>
          <p className="mt-8 text-[10px] text-slate-300 font-medium">© 2026 CampusGrab Marketplace. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

function FilterButton({ children, active, onClick }: { children: React.ReactNode, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
        active ? "bg-indigo-50 text-indigo-600" : "text-slate-500 hover:bg-slate-100"
      )}
    >
      {children}
    </button>
  );
}

function QuickAction({ to, icon, title, subtitle }: { to: string, icon: React.ReactNode, title: string, subtitle: string }) {
  return (
    <Link to={to} className="flex items-center justify-between p-4 rounded-2xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100 group">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center group-hover:bg-white group-hover:shadow-md transition-all">
          {icon}
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-slate-900">{title}</span>
          <span className="text-[10px] font-medium text-slate-400">{subtitle}</span>
        </div>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
    </Link>
  );
}

function ItemCard({ item, profile, onChat }: { item: Item, profile: UserProfile | null, onChat?: (e: React.MouseEvent) => void }) {
  const isSaved = profile?.savedItems?.includes(item.id);

  const toggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!profile) return;

    const profileRef = doc(db, 'profiles', profile.uid);
    const userRef = doc(db, 'users', profile.uid);
    try {
      await updateDoc(profileRef, {
        savedItems: isSaved ? arrayRemove(item.id) : arrayUnion(item.id)
      });
      await updateDoc(userRef, {
        savedItems: isSaved ? arrayRemove(item.id) : arrayUnion(item.id)
      });
    } catch (error) {
      console.error("Error toggling wishlist:", error);
    }
  };

  return (
    <Link to={`/item/${item.id}`} className="group block bg-white rounded-2xl border border-slate-100 overflow-hidden hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 relative">
      <div className="relative aspect-[1.1] overflow-hidden">
        <img 
          src={item.images[0] || `https://picsum.photos/seed/${item.id}/800/600`} 
          alt={item.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
          referrerPolicy="no-referrer"
        />
        
        <div className="absolute top-4 left-4 flex flex-col gap-2">
             <span className={cn(
               "px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest shadow-lg backdrop-blur-md",
               item.type === 'sale' ? "bg-emerald-500 text-white" : "bg-amber-400 text-slate-900"
             )}>
               {item.type === 'sale' ? 'Hot Deal' : 'Rent Now'}
             </span>
             {item.isNegotiable && (
               <span className="px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest bg-indigo-600 text-white shadow-lg backdrop-blur-md">
                 Negotiable
               </span>
             )}
             <span className="px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest bg-slate-900/80 text-white shadow-lg backdrop-blur-md border border-white/10">
               {item.condition}
             </span>
        </div>

        <button 
          onClick={toggleSave}
          className={cn(
            "absolute top-4 right-4 p-2 backdrop-blur-md rounded-xl transition-all border",
            isSaved 
              ? "bg-rose-500 text-white border-rose-500 shadow-lg shadow-rose-200" 
              : "bg-white/20 text-white hover:bg-white hover:text-rose-500 border-white/20"
          )}
        >
           <Heart className={cn("w-4 h-4", isSaved && "fill-current")} />
        </button>

        <div className="absolute bottom-4 left-4">
          <div className="bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10">
             <span className="text-sm font-black text-white">₹{item.price}</span>
          </div>
        </div>
      </div>
      
      <div className="p-5 space-y-4">
        <div>
          <h4 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1 mb-1">
            {item.title}
          </h4>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">({item.category})</p>
        </div>
        
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-2">
              <img 
                src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${item.sellerName}`} 
                className="w-8 h-8 rounded-full border border-slate-100 shadow-sm" 
                alt="Seller"
              />
              <div className="flex flex-col">
                 <span className="text-[11px] font-bold text-slate-700">{item.sellerName}</span>
                 <span className="text-[9px] font-black text-indigo-600 tracking-wider uppercase">{item.sellerStudentType || 'Student'}</span>
              </div>
           </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-50">
           <div className="flex flex-col gap-0.5 max-w-[75%]">
              <div className="flex items-center gap-1.5 text-indigo-600">
                 <MapPin className="w-3 h-3 flex-shrink-0" />
                 <span className="text-[10px] font-bold uppercase tracking-tight truncate">{item.location}</span>
              </div>
              <div className="text-[9px] font-bold text-slate-500 truncate mt-0.5 flex items-center gap-1">
                 <span className="opacity-70">🏫</span> <span className="truncate">{item.sellerCollege || 'Delhi NCR College'}</span>
              </div>
           </div>
           <button 
             onClick={onChat}
             className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-all flex-shrink-0"
           >
              <MessageSquare className="w-4 h-4" />
           </button>
        </div>
      </div>
    </Link>
  );
}
