import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs, deleteDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, Item } from '../types';
import { 
  User as UserIcon, 
  ShieldCheck, 
  Leaf, 
  Star, 
  Package, 
  Settings, 
  ExternalLink,
  Award,
  TrendingUp,
  Clock,
  Zap,
  Trash2,
  Info,
  LogOut,
  CheckCircle2,
  Home as HomeIcon,
  Heart,
  LayoutGrid,
  ShoppingBag,
  ArrowRight
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import ConfirmModal from '../components/ConfirmModal';

type TabType = 'listings' | 'saved';

export default function ProfilePage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('listings');
  const [userItems, setUserItems] = useState<Item[]>([]);
  const [savedItems, setSavedItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSoldConfirm, setShowSoldConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [itemToMarkSold, setItemToMarkSold] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showDeleteProfileConfirm, setShowDeleteProfileConfirm] = useState(false);
  const [isDeletingProfile, setIsDeletingProfile] = useState(false);

  const fetchUserItems = async () => {
    if (!profile) return;
    try {
      const q = query(collection(db, 'items'), where('sellerUid', '==', profile.uid));
      const querySnapshot = await getDocs(q);
      const items = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
      
      // Auto-removal logic: Delete items sold more than 14 days ago
      const now = new Date();
      const itemsToDelete: string[] = [];
      const validItems = items.filter(item => {
        if (item.status === 'sold' && item.soldAt) {
          const soldDate = new Date(item.soldAt);
          const diffDays = Math.ceil(Math.abs(now.getTime() - soldDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays > 14) {
            itemsToDelete.push(item.id);
            return false;
          }
        }
        return true;
      });

      // Perform deletions in background
      itemsToDelete.forEach(async (id) => {
        try {
          await deleteDoc(doc(db, 'items', id));
        } catch (e) {
          console.error("Auto-delete failed for", id, e);
        }
      });

      setUserItems(validItems);
    } catch (error) {
      console.error("Error fetching user items:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSavedItems = async () => {
    if (!profile?.savedItems || profile.savedItems.length === 0) {
      setSavedItems([]);
      return;
    }
    
    setLoadingSaved(true);
    try {
      // Firebase 'in' operator is limited to 10-30 IDs usually, but for campus apps 10 is usually enough item IDs
      // We'll chunk if needed or just handle first batch
      const relevantIds = profile.savedItems.slice(0, 30);
      const q = query(collection(db, 'items'), where('__name__', 'in', relevantIds));
      const snap = await getDocs(q);
      setSavedItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as Item)));
    } catch (error) {
      console.error("Error fetching saved items:", error);
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    fetchUserItems();
  }, [profile?.uid]);

  useEffect(() => {
    if (activeTab === 'saved') {
      fetchSavedItems();
    }
  }, [activeTab, profile?.savedItems]);

  const handleDeleteItem = async (itemId: string) => {
    setItemToDelete(itemId);
    setShowConfirm(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    
    setDeletingId(itemToDelete);
    setShowConfirm(false);
    try {
      await deleteDoc(doc(db, 'items', itemToDelete));
      setUserItems(prev => prev.filter(item => item.id !== itemToDelete));
    } catch (error) {
      console.error("Error deleting item:", error);
    } finally {
      setDeletingId(null);
      setItemToDelete(null);
    }
  };

  const handleMarkAsSold = (itemId: string) => {
    setItemToMarkSold(itemId);
    setShowSoldConfirm(true);
  };

  const confirmMarkAsSold = async () => {
    if (!itemToMarkSold) return;
    const item = userItems.find(i => i.id === itemToMarkSold);
    if (!item) return;

    setUpdatingId(itemToMarkSold);
    setShowSoldConfirm(false);
    try {
      const soldAt = serverTimestamp();
      
      // Update item status
      await updateDoc(doc(db, 'items', itemToMarkSold), { 
        status: 'sold',
        soldAt: soldAt
      });

      // Update seller's total earnings
      await updateDoc(doc(db, 'users', profile.uid), {
        totalEarnings: increment(item.price)
      });

      setUserItems(prev => prev.map(item => 
        item.id === itemToMarkSold ? { ...item, status: 'sold', soldAt: soldAt } : item
      ));
    } catch (error) {
      console.error("Error marking as sold:", error);
    } finally {
      setUpdatingId(null);
      setItemToMarkSold(null);
    }
  };

  const handleLogout = () => signOut(auth);

  const toggleStudentType = async () => {
    if (!profile) return;
    const newType = profile.studentType === 'hosteller' ? 'day-scholar' : 'hosteller';
    try {
      await updateDoc(doc(db, 'users', profile.uid), { studentType: newType });
      await updateDoc(doc(db, 'profiles', profile.uid), { studentType: newType });
    } catch (error) {
      console.error("Error updating student type:", error);
    }
  };

  const handleDeleteProfile = async () => {
    if (!profile) return;
    setIsDeletingProfile(true);
    try {
      const q = query(collection(db, 'items'), where('sellerUid', '==', profile.uid));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'items', d.id)));
      await Promise.all(deletePromises);

      await deleteDoc(doc(db, 'users', profile.uid));
      await deleteDoc(doc(db, 'profiles', profile.uid));

      const user = auth.currentUser;
      if (user) {
        await user.delete();
      }
      
      await signOut(auth);
    } catch (error: any) {
      console.error("Error deleting profile:", error);
      await signOut(auth);
    } finally {
      setIsDeletingProfile(false);
      setShowDeleteProfileConfirm(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="flex-1 min-h-screen bg-slate-50/50 pb-24">
      {/* Dynamic Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-indigo-500/[0.03] rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-violet-500/[0.03] rounded-full blur-[100px] translate-y-1/3 -translate-x-1/4" />
      </div>

      <div className="max-w-5xl mx-auto space-y-8 relative z-10 pt-12 px-6">
        {/* Profile Card */}
        <section className="bg-white rounded-[3rem] border border-slate-100 p-8 shadow-2xl shadow-indigo-100/50 overflow-hidden relative group">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/30 via-transparent to-slate-50/30 opacity-60 group-hover:scale-105 transition-transform duration-1000" />
          
          <div className="relative z-10 flex flex-col md:flex-row items-center gap-10">
            <div className="relative">
              <div className="w-44 h-44 bg-slate-50 rounded-[3rem] flex items-center justify-center overflow-hidden border-8 border-white shadow-xl relative group/avatar">
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover transition-transform group-hover/avatar:scale-110" />
                ) : (
                  <UserIcon className="w-24 h-24 text-slate-200" />
                )}
                {profile.isPremium && (
                  <div className="absolute inset-0 border-4 border-amber-400 rounded-[2.5rem] pointer-events-none animate-pulse" />
                )}
              </div>
              {profile.isVerified && (
                <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-3.5 rounded-2xl shadow-xl z-20 border-4 border-white">
                  <ShieldCheck size={24} />
                </div>
              )}
            </div>

            <div className="flex-1 text-center md:text-left space-y-6">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest bg-indigo-50 px-4 py-1.5 rounded-full border border-indigo-100">Verified Member</span>
                <button 
                  onClick={toggleStudentType}
                  className="group flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-50 px-4 py-1.5 rounded-full border border-slate-100 hover:bg-white hover:text-indigo-600 transition-all"
                >
                  {profile.studentType === 'hosteller' ? <Package size={14} className="group-hover:scale-110" /> : <HomeIcon size={14} className="group-hover:scale-110" />}
                  {profile.studentType}
                </button>
              </div>
              
              <div>
                <h2 className="text-5xl font-display font-black text-slate-900 tracking-tighter mb-1 leading-none">
                  {profile.displayName}
                </h2>
                <p className="text-slate-400 font-medium text-lg italic">{profile.email}</p>
              </div>
              
              <div className="flex flex-wrap justify-center md:justify-start gap-4">
                <Badge icon={<Star className="text-amber-500 fill-amber-500" />} label={`${profile.rating || 5} Rating`} />
                <Badge icon={<Leaf className="text-emerald-500" />} label={`${profile.ecoImpactScore || 0} Eco Score`} />
                <Badge icon={<Award className="text-indigo-500" />} label="Top Contributor" />
              </div>
            </div>

            <div className="flex flex-row md:flex-col gap-4">
              <button 
                onClick={() => navigate('/settings')}
                className="w-14 h-14 bg-white text-slate-400 hover:bg-slate-900 hover:text-white rounded-[1.5rem] transition-all flex items-center justify-center border border-slate-100 shadow-sm"
              >
                <Settings size={28} />
              </button>
              <button 
                onClick={handleLogout}
                className="w-14 h-14 bg-rose-50 text-rose-500 hover:bg-rose-600 hover:text-white rounded-[1.5rem] transition-all flex items-center justify-center border border-rose-100 shadow-sm"
              >
                <LogOut size={28} />
              </button>
            </div>
          </div>
        </section>

        {/* Improved Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            icon={<Package className="text-indigo-600" size={32} />} 
            label="Total Deals" 
            value={userItems.filter(i => i.status === 'sold' || i.status === 'rented').length.toString()} 
            color="bg-indigo-50"
            trend="+12%"
          />
          <StatCard 
            icon={<TrendingUp className="text-emerald-600" size={32} />} 
            label="Life Earnings" 
            value={`₹${profile.totalEarnings || 0}`} 
            color="bg-emerald-50"
            trend="Live"
          />
          <StatCard 
            icon={<Clock className="text-amber-600" size={32} />} 
            label="Active Offers" 
            value={userItems.filter(i => i.status === 'available').length.toString()} 
            color="bg-amber-50"
          />
        </div>

        {/* Tabbed Content */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 bg-white p-2 rounded-[2rem] border border-slate-100 w-fit shadow-sm">
             <TabButton 
                active={activeTab === 'listings'} 
                onClick={() => setActiveTab('listings')} 
                icon={<LayoutGrid size={18} />} 
                label="My Listings" 
                count={userItems.length}
             />
             <TabButton 
                active={activeTab === 'saved'} 
                onClick={() => setActiveTab('saved')} 
                icon={<Heart size={18} />} 
                label="Saved Items" 
                count={profile.savedItems?.length || 0}
             />
          </div>

          <div className="min-h-[400px]">
             <AnimatePresence mode="wait">
               {activeTab === 'listings' ? (
                 <motion.div 
                    key="listings"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-6"
                 >
                   {userItems.length > 0 ? userItems.map(item => (
                     <ItemCard 
                        key={item.id} 
                        item={item} 
                        isOwner 
                        onDelete={() => handleDeleteItem(item.id)}
                        onSold={() => handleMarkAsSold(item.id)}
                        loading={deletingId === item.id || updatingId === item.id}
                     />
                   )) : (
                     <EmptyState message="You haven't listed any items yet." />
                   )}
                 </motion.div>
               ) : (
                 <motion.div 
                    key="saved"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-6"
                 >
                   {loadingSaved ? (
                     <div className="col-span-2 py-20 text-center flex flex-col items-center gap-4 text-slate-400">
                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                           <Clock size={40} />
                        </motion.div>
                        <p className="font-bold uppercase tracking-widest text-xs">Loading your favorites...</p>
                     </div>
                   ) : savedItems.length > 0 ? savedItems.map(item => (
                     <ItemCard key={item.id} item={item} />
                   )) : (
                     <EmptyState message="Your wishlist is empty. Start exploring!" />
                   )}
                 </motion.div>
               )}
             </AnimatePresence>
          </div>
        </div>

        {/* Danger Zone Section */}
        <section className="pt-12 border-t border-slate-100">
          <div className="bg-rose-50/50 rounded-[3rem] p-10 border border-rose-100 flex flex-col md:flex-row items-center justify-between gap-8 group overflow-hidden relative">
            <div className="absolute -bottom-12 -right-12 w-64 h-64 bg-rose-500/[0.03] rounded-full blur-3xl group-hover:scale-150 transition-transform duration-1000" />
            
            <div className="relative z-10 text-center md:text-left max-w-sm">
              <h3 className="text-2xl font-black text-rose-600 mb-2 uppercase tracking-tight">Danger Zone</h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed">
                Deleting your account will permanently remove all your listings, messages, and profile data from our campus database.
              </p>
            </div>
            <button 
              onClick={() => setShowDeleteProfileConfirm(true)}
              className="relative z-10 px-8 py-4 bg-rose-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-rose-700 transition-all shadow-xl shadow-rose-100 active:scale-95 flex items-center gap-3"
            >
              Delete Account <Trash2 size={16} />
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal 
        isOpen={showConfirm}
        title="Delete Listing?"
        message="Are you sure you want to remove this listing? This action cannot be undone."
        onConfirm={confirmDelete}
        onCancel={() => setShowConfirm(false)}
        confirmText="Delete"
        isDestructive={true}
      />

      <ConfirmModal 
        isOpen={showSoldConfirm}
        title="Mark as Sold?"
        message="Congratulations on your sale! Marking this as sold will hide it from the marketplace. It will be automatically deleted after 14 days."
        onConfirm={confirmMarkAsSold}
        onCancel={() => setShowSoldConfirm(false)}
        confirmText="Mark as Sold"
      />

      <ConfirmModal 
        isOpen={showDeleteProfileConfirm}
        title="Delete Your Account?"
        message="This will permanently erase all your data from Campus Grab. If you have active listings, they will be removed immediately. Are you absolutely sure?"
        onConfirm={handleDeleteProfile}
        onCancel={() => setShowDeleteProfileConfirm(false)}
        confirmText={isDeletingProfile ? "Deleting..." : "Permanently Delete"}
        isDestructive={true}
      />
    </div>
  );
}

function StatCard({ icon, label, value, color, trend }: { icon: React.ReactNode, label: string, value: string, color: string, trend?: string }) {
  return (
    <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col gap-6 relative overflow-hidden group">
      <div className={cn("w-16 h-16 rounded-[1.5rem] flex items-center justify-center transition-transform group-hover:scale-110 duration-500", color)}>
        {icon}
      </div>
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <div className="flex items-baseline gap-3">
          <p className="text-4xl font-black text-slate-900 tracking-tight">{value}</p>
          {trend && <span className="text-[10px] font-black text-emerald-500 uppercase">{trend}</span>}
        </div>
      </div>
    </div>
  );
}

function Badge({ icon, label }: { icon: React.ReactNode, label: string }) {
  return (
    <div className="flex items-center gap-2.5 bg-white border border-slate-100 px-5 py-2.5 rounded-2xl shadow-sm hover:translate-y-[-2px] transition-all cursor-default">
      {icon}
      <span className="text-xs font-black text-slate-900 uppercase tracking-widest">{label}</span>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, count }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, count: number }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-6 py-3.5 rounded-[1.5rem] text-xs font-black uppercase tracking-widest transition-all",
        active 
          ? "bg-slate-900 text-white shadow-xl shadow-slate-200" 
          : "text-slate-400 hover:bg-slate-50 hover:text-slate-600"
      )}
    >
      {icon}
      {label}
      <span className={cn(
        "px-2 py-0.5 rounded-lg text-[9px] min-w-[20px] text-center",
        active ? "bg-white/20" : "bg-slate-100 text-slate-400"
      )}>{count}</span>
    </button>
  );
}

function ItemCard({ item, isOwner, onDelete, onSold, loading }: { item: Item, isOwner?: boolean, onDelete?: () => void, onSold?: () => void, loading?: boolean, key?: any }) {
  return (
    <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 flex gap-6 items-center group relative overflow-hidden hover:shadow-xl hover:shadow-indigo-100/50 transition-all">
      <Link to={`/item/${item.id}`} className="w-28 h-28 bg-slate-100 rounded-3xl overflow-hidden flex-shrink-0 relative group/img">
        <img src={item.images[0] || `https://picsum.photos/seed/${item.id}/400/400`} alt={item.title} className="w-full h-full object-cover transition-transform group-hover/img:scale-110 duration-700" />
        {item.status !== 'available' && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center">
             <span className="text-[10px] font-black text-white uppercase tracking-widest">{item.status}</span>
          </div>
        )}
      </Link>
      <div className="flex-1 min-w-0 space-y-4">
        <div>
          <h4 className="text-xl font-black text-slate-900 truncate tracking-tight">{item.title}</h4>
          <p className="text-lg font-bold text-indigo-600">₹{item.price}</p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <span className={cn(
            "text-[9px] font-black uppercase px-2.5 py-1 rounded-lg border",
            item.status === 'available' ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-100"
          )}>
            {item.status}
          </span>
          <span className="text-[9px] text-slate-500 font-bold bg-slate-100/50 px-2.5 py-1 rounded-lg border border-slate-100 flex items-center gap-1">
            🏫 {item.sellerCollege || 'Campus Student'}
          </span>
          {isOwner && item.status === 'available' && (
            <button 
              onClick={onSold}
              disabled={loading}
              className="text-[9px] font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-widest flex items-center gap-1.5 bg-indigo-50/50 px-3 py-1 rounded-lg transition-colors"
            >
              {loading ? "..." : <><CheckCircle2 size={12} /> Mark Sold</>}
            </button>
          )}
        </div>
      </div>
      
      {isOwner ? (
        <button 
          onClick={onDelete}
          disabled={loading}
          className="p-3.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all opacity-0 group-hover:opacity-100 disabled:opacity-30"
        >
          {loading ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><Clock size={18} /></motion.div> : <Trash2 size={20} />}
        </button>
      ) : (
        <Link to={`/item/${item.id}`} className="p-3.5 bg-slate-50 text-slate-400 hover:bg-indigo-600 hover:text-white rounded-2xl transition-all opacity-0 group-hover:opacity-100">
           <ArrowRight size={20} />
        </Link>
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="col-span-2 py-24 text-center bg-white rounded-[3rem] border border-dashed border-slate-200 flex flex-col items-center gap-6">
       <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center">
          <ShoppingBag className="text-slate-200" size={40} />
       </div>
       <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-xs max-w-xs">{message}</p>
       <Link to="/" className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold uppercase tracking-widest text-[10px] shadow-lg shadow-indigo-100 hover:scale-105 transition-all">Start Shopping</Link>
    </div>
  );
}
