import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';
import { Package, Plus, Trash2, CheckCircle2, Info, Sparkles, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import AlertModal from '../components/AlertModal';

interface BulkItem {
  id: string;
  title: string;
  price: string;
  category: string;
}

export default function BulkListingPage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [listingCount, setListingCount] = useState<number | null>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });
  const [items, setItems] = useState<BulkItem[]>([
    { id: '1', title: '', price: '', category: 'Books' }
  ]);

  useEffect(() => {
    if (!profile) return;
    const fetchListingCount = async () => {
      const q = query(collection(db, 'items'), where('sellerUid', '==', profile.uid));
      const snap = await getDocs(q);
      setListingCount(snap.size);
    };
    fetchListingCount();
  }, [profile]);

  const categories = ['Books', 'Academic', 'Electronics', 'Furniture', 'Clothing', 'Sports', 'Other'];

  const addItem = () => {
    setItems([...items, { id: Math.random().toString(), title: '', price: '', category: 'Books' }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof BulkItem, value: string) => {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    // PREMIUM CHECK
    if (!profile.isPremium && (listingCount || 0) + items.length > 2) {
      setShowAlert(true);
      return;
    }
    
    setLoading(true);
    try {
      // Validate items
      items.forEach((item, index) => {
        if (item.title.length > 150) {
          throw new Error(`Item ${index + 1} title must be less than 150 characters.`);
        }
        if (Number.isNaN(Number(item.price)) || Number(item.price) < 0) {
          throw new Error(`Item ${index + 1} has an invalid price.`);
        }
      });

      const promises = items.map(item => {
        const newItem = {
          sellerUid: profile.uid,
          sellerName: profile.displayName,
          sellerStudentType: profile.studentType || 'hosteller',
          sellerCollege: profile.college || 'Campus Student',
          title: item.title,
          description: "Part of a 'Leaving Hostel' bulk listing.",
          price: Number(item.price),
          category: item.category,
          type: 'sale',
          images: [],
          status: 'available',
          location: 'Hostel',
          isBulk: true,
          createdAt: serverTimestamp(),
        };
        return addDoc(collection(db, 'items'), newItem);
      });
      
      await Promise.all(promises);
      setSuccess(true);
      setTimeout(() => navigate('/'), 2000);
    } catch (error: any) {
      console.error("Error adding bulk items:", error);
      setErrorAlert({
        show: true,
        title: "Bulk Listing Failed",
        message: error.message || "Something went wrong. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-center">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mb-6"
        >
          <Sparkles className="w-10 h-10 text-indigo-600" />
        </motion.div>
        <h2 className="text-3xl font-bold text-slate-900 mb-2">Bulk Listing Live!</h2>
        <p className="text-slate-500">All {items.length} items have been listed successfully.</p>
      </div>
    );
  }

  const isLimitReached = !profile?.isPremium && (listingCount || 0) >= 2;
  const daysUntilReset = () => {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const diffTime = Math.abs(nextMonth.getTime() - now.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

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
              alt="Hostel" 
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
               <Package className="w-10 h-10 text-white" />
             </motion.div>
             <motion.div 
               animate={{ scale: [1, 1.1, 1] }}
               transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
               className="w-16 h-16 bg-white/20 rounded-[1.25rem] border border-white/20 flex items-center justify-center rotate-6 translate-x-4"
             >
               <Zap className="w-6 h-6 text-amber-300" />
             </motion.div>
          </div>

          <div className="relative z-10 max-w-2xl">
            <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
              <div>
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 mb-6"
                >
                  <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10">
                    <Package className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest">Bulk Listing Service</span>
                </motion.div>
                <h2 className="text-5xl md:text-6xl font-display font-black text-white mb-4 tracking-tight">Leaving <br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white italic font-medium font-sans text-3xl md:text-5xl">Hostel?</span></h2>
                <p className="text-slate-400 font-medium text-lg leading-relaxed max-w-sm">Move out faster by listing all your items at once. Trusted by graduating seniors.</p>
              </div>
              {!profile?.isPremium && (
                <div className="text-right bg-white/5 backdrop-blur-xl p-6 rounded-3xl border border-white/10 shadow-2xl">
                  <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest mb-3">Free Tier Limit</p>
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                      <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden mb-1.5">
                        <div 
                          className={cn(
                            "h-full transition-all",
                            (listingCount || 0) >= 2 ? "bg-red-500" : "bg-indigo-400"
                          )} 
                          style={{ width: `${Math.min(((listingCount || 0) / 2) * 100, 100)}%` }} 
                        />
                      </div>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Resets in {daysUntilReset()} days</span>
                    </div>
                    <span className="text-2xl font-black text-white">{listingCount || 0}/2</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

      {isLimitReached ? (
        <div className="bg-white p-12 rounded-[2.5rem] border border-slate-200 text-center shadow-xl shadow-slate-200/50">
          <div className="w-20 h-20 bg-amber-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Zap className="w-10 h-10 text-amber-600" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-4">Premium Feature</h3>
          <p className="text-slate-500 mb-8 max-w-sm mx-auto">
            Bulk listing is optimized for students moving out. Upgrade to **Campus Grab Premium** to list multiple items at once!
          </p>
          <button 
            onClick={() => navigate('/profile')}
            className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:scale-105 transition-all"
          >
            Go Premium
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
        <AnimatePresence mode="popLayout">
          {items.map((item, index) => (
            <motion.div 
              layout
              key={item.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative group"
            >
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-900 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {index + 1}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5 space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Item Name</label>
                  <input 
                    required
                    type="text"
                    placeholder="e.g. Study Table"
                    value={item.title}
                    onChange={e => updateItem(item.id, 'title', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-2 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                
                <div className="md:col-span-3 space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Category</label>
                  <select 
                    value={item.category}
                    onChange={e => updateItem(item.id, 'category', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-2 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all appearance-none"
                  >
                    {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>

                <div className="md:col-span-3 space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Price (₹)</label>
                  <input 
                    required
                    type="number"
                    placeholder="500"
                    value={item.price}
                    onChange={e => updateItem(item.id, 'price', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-2 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>

                <div className="md:col-span-1 flex justify-center">
                  <button 
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        <button 
          type="button"
          onClick={addItem}
          className="w-full py-4 border-2 border-dashed border-slate-200 rounded-3xl text-slate-500 font-bold hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add Another Item
        </button>

        <div className="bg-amber-50 p-6 rounded-3xl flex items-start gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <Info className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <p className="font-bold text-amber-900">Quick Listing Tip</p>
            <p className="text-sm text-amber-700">Bulk listings are automatically tagged as 'Hostel' location and 'Sale' type. You can edit individual items later if needed.</p>
          </div>
        </div>

        <button 
          disabled={loading}
          className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-2xl font-bold text-lg shadow-xl shadow-indigo-100 transition-all"
        >
          {loading ? "Listing All Items..." : `Post ${items.length} Items`}
        </button>
      </form>
      )}

      <AlertModal 
        isOpen={showAlert}
        title="Listing Limit Reached"
        message="Free tier users can only list 2 items. Bulk listing is a Premium feature for users moving out of hostels."
        onClose={() => setShowAlert(false)}
      />

      <AlertModal 
        isOpen={errorAlert.show}
        title={errorAlert.title}
        message={errorAlert.message}
        onClose={() => setErrorAlert({ ...errorAlert, show: false })}
      />
    </div>
    </div>
  );
}
