import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateProfile, updatePassword, reauthenticateWithCredential, EmailAuthProvider, signOut } from 'firebase/auth';
import { doc, updateDoc, collection, query, where, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';
import { 
  User, 
  Lock, 
  ChevronLeft, 
  Save, 
  AlertCircle,
  CheckCircle2,
  Loader2,
  Settings,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export default function SettingsPage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  const [isWiping, setIsWiping] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const handleResetAccount = async () => {
    if (!profile || !auth.currentUser) return;
    setIsWiping(true);
    setMessage(null);
    try {
      const batch = writeBatch(db);

      // 1. Delete items listed by the user
      const itemsQuery = query(collection(db, 'items'), where('sellerUid', '==', profile.uid));
      const itemsSnap = await getDocs(itemsQuery);
      itemsSnap.docs.forEach(docSnap => {
        batch.delete(docSnap.ref);
      });

      // 2. Delete freelance posts created by the user
      const freelanceQuery = query(collection(db, 'freelance'), where('clientUid', '==', profile.uid));
      const freelanceSnap = await getDocs(freelanceQuery);
      freelanceSnap.docs.forEach(docSnap => {
        batch.delete(docSnap.ref);
      });

      // 3. Delete chats the user participates in
      const chatsQuery = query(collection(db, 'chats'), where('participants', 'array-contains', profile.uid));
      const chatsSnap = await getDocs(chatsQuery);
      chatsSnap.docs.forEach(docSnap => {
        batch.delete(docSnap.ref);
      });

      // 4. Delete user documents
      const userRef = doc(db, 'users', profile.uid);
      const profileRef = doc(db, 'profiles', profile.uid);
      batch.delete(userRef);
      batch.delete(profileRef);

      // Commit all deletions
      await batch.commit();

      // Sign out
      await signOut(auth);
      
      // Force refreshing the app layout
      window.location.href = "/";
    } catch (error: any) {
      console.error("Error resetting account:", error);
      setMessage({ text: "Failed to reset testing data: " + error.message, type: 'error' });
    } finally {
      setIsWiping(false);
      setShowConfirmReset(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auth.currentUser) return;
    
    setIsUpdatingProfile(true);
    setMessage(null);
    try {
      // Update Firebase Auth profile
      await updateProfile(auth.currentUser, { displayName });
      
      // Update Firestore user document
      const userRef = doc(db, 'users', profile.uid);
      const profileRef = doc(db, 'profiles', profile.uid);
      
      await updateDoc(userRef, { displayName });
      await updateDoc(profileRef, { displayName });
      
      setMessage({ text: "Profile updated successfully!", type: 'success' });
    } catch (error: any) {
      console.error("Error updating profile:", error);
      setMessage({ text: error.message, type: 'error' });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !auth.currentUser.email) return;
    
    if (newPassword !== confirmPassword) {
      setMessage({ text: "Passwords do not match.", type: 'error' });
      return;
    }

    setIsUpdatingPassword(true);
    setMessage(null);
    try {
      // Re-authenticate user first (required for password updates)
      const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      
      // Update password
      await updatePassword(auth.currentUser, newPassword);
      
      setMessage({ text: "Password updated successfully!", type: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      console.error("Error updating password:", error);
      setMessage({ text: error.message === 'auth/wrong-password' ? "Incorrect current password." : error.message, type: 'error' });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  if (!profile) return null;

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
              alt="Settings" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Floating Animated Elements (Decoration) */}
          <div className="absolute top-0 right-0 p-8 h-full hidden lg:flex flex-col justify-center gap-8 pointer-events-none opacity-40 z-0">
             <motion.div 
               animate={{ rotate: [0, 360] }}
               transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
               className="w-24 h-24 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 flex items-center justify-center -rotate-12 translate-x-12"
             >
               <Settings className="w-10 h-10 text-white" />
             </motion.div>
             <motion.div 
               animate={{ scale: [1, 1.1, 1] }}
               transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
               className="w-20 h-20 bg-indigo-500/20 backdrop-blur-3xl rounded-full border border-white/20 flex items-center justify-center rotate-6 -translate-x-4"
             >
               <Lock className="w-8 h-8 text-white" />
             </motion.div>
          </div>

          <div className="relative z-10 max-w-2xl">
            <div className="flex items-center gap-4 mb-8">
              <button 
                onClick={() => navigate('/profile')}
                className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 text-white hover:bg-white/20 transition-all"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h2 className="text-4xl md:text-5xl font-display font-black text-white tracking-tight">Account <br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white italic font-medium font-sans text-2xl md:text-4xl">Settings.</span></h2>
            </div>
            <p className="text-slate-400 font-medium text-lg leading-relaxed max-w-sm">Manage your profile, update your password, and secure your campus account.</p>
          </div>
        </section>

      <div className="max-w-2xl mx-auto relative z-10 pb-24">

      <AnimatePresence>
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={cn(
              "p-4 rounded-2xl mb-8 flex items-center gap-3 border shadow-sm",
              message.type === 'success' ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-red-50 text-red-700 border-red-100"
            )}
          >
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <span className="text-sm font-bold">{message.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-8">
        {/* Profile Info */}
        <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center">
              <User className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Profile Information</h3>
              <p className="text-sm text-slate-500 font-medium tracking-tight">How you appear to other students</p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-6">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Username / Display Name</label>
              <input 
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="Ex: John University"
              />
            </div>
            <div className="opacity-60">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Email Address (Permanent)</label>
              <input 
                type="email"
                disabled
                value={profile.email}
                className="w-full p-4 bg-slate-100 border border-slate-200 rounded-2xl cursor-not-allowed font-medium text-slate-500"
              />
              <p className="text-[9px] text-slate-400 mt-2 ml-1 font-bold italic">University email cannot be changed for security reasons.</p>
            </div>

            <button 
              type="submit"
              disabled={isUpdatingProfile}
              className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-2xl font-bold transition-all shadow-xl shadow-indigo-100 flex items-center gap-2"
            >
              {isUpdatingProfile ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              Save Changes
            </button>
          </form>
        </section>

        {/* Password Update */}
        <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center">
              <Lock className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Security</h3>
              <p className="text-sm text-slate-500 font-medium tracking-tight">Keep your campus account safe</p>
            </div>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-6">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Current Password</label>
              <input 
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="••••••••"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">New Password</label>
                <input 
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  placeholder="Min 6 chars"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Confirm Password</label>
                <input 
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={isUpdatingPassword}
              className="px-8 py-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white rounded-2xl font-bold transition-all shadow-xl shadow-slate-100 flex items-center gap-2"
            >
              {isUpdatingPassword ? <Loader2 className="w-5 h-5 animate-spin" /> : <Lock className="w-5 h-5" />}
              Update Password
            </button>
          </form>
        </section>

        {/* Danger Zone */}
        <section className="bg-rose-50/20 rounded-3xl border border-rose-100 p-8 shadow-sm">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center">
              <Trash2 className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Danger Zone</h3>
              <p className="text-sm text-slate-500 font-medium tracking-tight">Irreversibly delete and reset app data</p>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-xs text-slate-500 leading-relaxed font-semibold">
              This will instantly delete your listings, active chats, freelance offers, and university profiles from the Firestore database. You will be signed out immediately and can sign up fresh.
            </p>

            {!showConfirmReset ? (
              <button
                type="button"
                onClick={() => setShowConfirmReset(true)}
                className="px-6 py-4 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-rose-100 flex items-center gap-2 text-xs"
              >
                <Trash2 className="w-4 h-4" />
                Wipe My Testing Data & Reset Account
              </button>
            ) : (
              <div className="bg-white p-6 rounded-2xl border border-rose-200 space-y-4">
                <p className="text-xs text-rose-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> Are you absolutely sure? This cannot be undone. All your listings will be permanently gone.
                </p>
                <div className="flex gap-4">
                  <button
                    type="button"
                    disabled={isWiping}
                    onClick={handleResetAccount}
                    className="px-4 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 disabled:bg-rose-400"
                  >
                    {isWiping ? (
                      <>
                        <RefreshCw className="w-3 h-3 animate-spin" /> Wiping Data...
                      </>
                    ) : (
                      "Yes, Delete Everything"
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isWiping}
                    onClick={() => setShowConfirmReset(false)}
                    className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
    </div>
    </div>
  );
}
