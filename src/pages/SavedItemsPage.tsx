import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, updateDoc, arrayRemove } from 'firebase/firestore';
import { db } from '../firebase';
import { Item, UserProfile } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, ArrowRight, MapPin, Tag, Trash2, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export default function SavedItemsPage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [savedItems, setSavedItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSavedItems = async () => {
    if (!profile) {
      setLoading(false);
      return;
    }

    if (!profile.savedItems || profile.savedItems.length === 0) {
      setSavedItems([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      // Retrieve the current saved item IDs (up to 30)
      const relevantIds = profile.savedItems.slice(0, 30);
      const q = query(collection(db, 'items'), where('__name__', 'in', relevantIds));
      const snap = await getDocs(q);
      
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
      setSavedItems(items);
    } catch (error) {
      console.error("Error fetching saved items:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedItems();
  }, [profile?.savedItems, profile?.uid]);

  const handleUnsave = async (itemId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!profile) return;

    try {
      // Remove from state immediately for optimistic UI
      setSavedItems(prev => prev.filter(item => item.id !== itemId));

      const profileRef = doc(db, 'profiles', profile.uid);
      const userRef = doc(db, 'users', profile.uid);
      
      await updateDoc(profileRef, {
        savedItems: arrayRemove(itemId)
      });
      await updateDoc(userRef, {
        savedItems: arrayRemove(itemId)
      });
    } catch (error) {
      console.error("Error removing saved item:", error);
      // Re-fetch in case of error
      fetchSavedItems();
    }
  };

  if (!profile) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
          <ShoppingBag size={32} />
        </div>
        <p className="font-bold text-slate-800 text-lg">Please sign in to view saved items</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-24">
      {/* Background Orbs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-rose-500/[0.02] rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-indigo-500/[0.02] rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 font-black uppercase text-xs tracking-widest mb-2">
              <Heart size={16} className="fill-indigo-600" />
              Your Personal Wishlist
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-black text-slate-900 tracking-tight">Saved Items</h1>
            <p className="text-slate-500 font-medium">Keep track of listings you are interested in. Buying, renting or trading has never been easier.</p>
          </div>
          <Link 
            to="/" 
            className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-md active:scale-95 flex items-center gap-2"
          >
            Explore Listings
          </Link>
        </div>

        {loading ? (
          <div className="py-24 text-center flex flex-col items-center justify-center gap-4 text-slate-400">
            <motion.div 
              animate={{ rotate: 360 }} 
              transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
              className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full"
            />
            <p className="font-black uppercase tracking-widest text-xs">Loading Wishlist...</p>
          </div>
        ) : savedItems.length > 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            <AnimatePresence>
              {savedItems.map(item => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.9, y: 10 }}
                  transition={{ duration: 0.3 }}
                >
                  <Link 
                    to={`/item/${item.id}`} 
                    className="group block bg-white rounded-2xl border border-slate-100 overflow-hidden hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 relative"
                  >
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
                          item.type === 'sale' ? "bg-emerald-500/90 text-white" : "bg-amber-500/90 text-slate-950"
                        )}>
                          For {item.type}
                        </span>
                        {item.status !== 'available' && (
                          <span className="px-2 py-1 bg-rose-600/90 text-white rounded-lg text-[8px] font-black uppercase tracking-widest shadow-lg backdrop-blur-md">
                            {item.status}
                          </span>
                        )}
                      </div>

                      <button
                        onClick={(e) => handleUnsave(item.id, e)}
                        className="absolute top-4 right-4 p-2 bg-white/90 hover:bg-rose-50 rounded-xl transition-all shadow-md group/btn text-rose-500 border border-transparent hover:border-rose-100"
                      >
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500 group-hover/btn:scale-110 transition-transform" />
                      </button>
                    </div>

                    <div className="p-5 space-y-4">
                      <div>
                        <div className="flex justify-between items-start mb-1 h-14 overflow-hidden">
                          <h3 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug">
                            {item.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                          <Tag size={12} className="text-slate-300" />
                          {item.category}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                        <div>
                          <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Price</p>
                          <p className="text-lg font-bold text-indigo-600">₹{item.price}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Seller Location</p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-700 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100">
                            <MapPin size={10} className="text-indigo-500" />
                            {item.location || 'Campus'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-24 text-center max-w-sm mx-auto flex flex-col items-center justify-center bg-white p-12 border border-slate-100 rounded-[3rem] shadow-xl shadow-indigo-100/30"
          >
            <div className="p-5 bg-indigo-50 rounded-full text-indigo-600 mb-6 shrink-0 relative animate-pulse">
              <Heart size={36} className="fill-indigo-100" />
            </div>
            <h3 className="text-xl font-black text-slate-900 mb-2 leading-none">Your Wishlist is Empty</h3>
            <p className="text-slate-400 font-medium text-xs leading-relaxed mb-6">
              Browse campus listings, notes, cycles, gadgets and tap the heart icon to save products you love!
            </p>
            <Link 
              to="/" 
              className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black uppercase tracking-widest text-[10px] rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/30"
            >
              Start Exploring <ArrowRight size={14} />
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  );
}
