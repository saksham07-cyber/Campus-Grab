import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { onAuthStateChanged, signOut, User, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendEmailVerification } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, deleteDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile, COLLEGES } from './types';
import { 
  ShoppingBag, 
  PlusCircle, 
  MessageSquare, 
  User as UserIcon, 
  ShieldCheck, 
  Leaf, 
  LogOut,
  Package,
  Home as HomeIcon,
  Zap,
  Menu,
  X,
  Sparkles,
  Loader2,
  Briefcase,
  ArrowRight,
  Heart,
  Wallet,
  Compass,
  Search,
  Plus,
  Rocket,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

// Pages
import MarketplacePage from './pages/MarketplacePage';
import FreelancePage from './pages/FreelancePage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import SellPage from './pages/SellPage';
import ProfilePage from './pages/ProfilePage';
import ChatListPage from './pages/ChatListPage';
import ChatRoomPage from './pages/ChatRoomPage';
import BulkListingPage from './pages/BulkListingPage';
import EditItemPage from './pages/EditItemPage';
import SettingsPage from './pages/SettingsPage';
import ExplorePage from './pages/ExplorePage';
import EventsPage from './pages/EventsPage';
import SavedItemsPage from './pages/SavedItemsPage';
import NotificationPopup from './components/NotificationPopup';
import HelpChatbot from './components/HelpChatbot';
import InstallPrompt from './components/InstallPrompt';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [studentType, setStudentType] = useState<'hosteller' | 'day-scholar'>('hosteller');
  const [selectedCollegeId, setSelectedCollegeId] = useState('jssaten');
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verificationResent, setVerificationResent] = useState(false);
  const [checkVerificationLoading, setCheckVerificationLoading] = useState(false);

  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const chatsRef = collection(db, 'chats');
    const q = query(chatsRef, where('participants', 'array-contains', user.uid));
    
    // We'll just count active chats for now as a simple proxy for "messages"
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUnreadCount(snapshot.size);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      try {
        if (currentUser) {
          // RESTRICT TO .EDU ID (Allow saksham for testing)
          const emailVal = currentUser.email?.toLowerCase() || '';
          const isEduEmail = emailVal.endsWith('.edu') || emailVal.includes('.edu.') || emailVal === 'saksham07gupta11@gmail.com';
          
          if (!isEduEmail) {
            await signOut(auth);
            setAuthError("Unauthorized email. Access is strictly limited to verified .edu university accounts.");
            setUser(null);
            setProfile(null);
            setNeedsVerification(false);
            return;
          }

          if (!currentUser.emailVerified && currentUser.email !== 'saksham07gupta11@gmail.com') {
            setUser(currentUser);
            setNeedsVerification(true);
            setProfile(null);
            setLoading(false);
            return;
          }

          setNeedsVerification(false);
          setUser(currentUser);
          
          // Set up real-time profile listener
          const docRef = doc(db, 'users', currentUser.uid);
          unsubscribeProfile = onSnapshot(docRef, (snapshot) => {
            if (snapshot.exists()) {
              setProfile(snapshot.data() as UserProfile);
            }
          });

          // Check if doc exists for initial setup if needed (though onSnapshot handles existence)
          const docSnap = await getDoc(docRef);
          if (!docSnap.exists()) {
            const selectedCollegeName = COLLEGES.find(c => c.id === selectedCollegeId)?.name || 'Campus Student';
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              displayName: currentUser.displayName || displayName || 'Anonymous Student',
              email: currentUser.email || '',
              photoURL: currentUser.photoURL || '',
              isVerified: true, // Marked verified automatically since their email of .edu is verified!
              isPremium: false,
              rating: 5,
              ratingCount: 0,
              ecoImpactScore: 0,
              totalEarnings: 0,
              reviewCount: 0,
              averageRating: 0,
              studentType: studentType, 
              collegeId: selectedCollegeId,
              college: selectedCollegeName,
              createdAt: new Date().toISOString(),
            };
            await setDoc(docRef, newProfile);
            await setDoc(doc(db, 'profiles', currentUser.uid), {
              uid: currentUser.uid,
              displayName: newProfile.displayName,
              photoURL: newProfile.photoURL,
              isVerified: true,
              isPremium: false,
              rating: 5,
              ratingCount: 0,
              ecoImpactScore: 0,
              totalEarnings: 0,
              reviewCount: 0,
              averageRating: 0,
              studentType: studentType,
              collegeId: selectedCollegeId,
              college: selectedCollegeName,
            });
            // Profile listener will pick up this new document
          }
        } else {
          setUser(null);
          setProfile(null);
          setNeedsVerification(false);
          if (unsubscribeProfile) unsubscribeProfile();
        }
      } catch (error) {
        console.error("Auth status sync error:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [displayName, studentType, selectedCollegeId]);

  // Auto-cleanup for sold items
  useEffect(() => {
    if (!user) return;

    const cleanupSoldItems = async () => {
      try {
        const q = query(
          collection(db, 'items'), 
          where('sellerUid', '==', user.uid),
          where('status', '==', 'sold')
        );
        const snap = await getDocs(q);
        const now = new Date();
        
        snap.docs.forEach(async (document) => {
          const data = document.data();
          if (data.soldAt) {
            const soldDate = new Date(data.soldAt);
            const diffDays = Math.ceil(Math.abs(now.getTime() - soldDate.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays > 14) {
              await deleteDoc(doc(db, 'items', document.id));
              console.log(`Auto-deleted old sold item: ${document.id}`);
            }
          }
        });
      } catch (error) {
        console.error("Cleanup error:", error);
      }
    };

    cleanupSoldItems();
  }, [user]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthError(null);

    // College academic email validation (Allow saksham dev email)
    const emailLow = email.toLowerCase();
    const isDevSecret = emailLow === 'saksham07gupta11@gmail.com';

    if (authMode === 'signup') {
      const selectedCollege = COLLEGES.find(c => c.id === selectedCollegeId);
      if (!selectedCollege) {
        setAuthError("Please select a valid college.");
        setIsLoggingIn(false);
        return;
      }

      if (!isDevSecret) {
        const isValidDomain = selectedCollege.domains.some(domain => {
          if (domain.startsWith('.')) {
            return emailLow.endsWith(domain) || emailLow.includes(domain + '.');
          } else {
            return emailLow.endsWith('@' + domain) || emailLow.endsWith('.' + domain);
          }
        });

        if (!isValidDomain) {
          const expectedEndings = selectedCollege.domains.map(d => `@${d}`).join(" or ");
          setAuthError(`For ${selectedCollege.name}, your academic email must end with ${expectedEndings}`);
          setIsLoggingIn(false);
          return;
        }
      }
    } else {
      const isValidGeneric = emailLow.endsWith('.edu') || emailLow.includes('.edu.') || emailLow.endsWith('.ac.in') || emailLow.includes('.ac.in.') || isDevSecret;
      if (!isValidGeneric) {
        setAuthError("Use your university (.edu or .ac.in) email address to log in.");
        setIsLoggingIn(false);
        return;
      }
    }

    try {
      if (authMode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName });
        try {
          await sendEmailVerification(userCredential.user);
          setVerificationResent(true);
        } catch (verifErr) {
          console.error("Failed to send initial verification email:", verifErr);
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      console.error("Email auth failed:", error);
      let errMsg = error.message;
      if (error.code === 'auth/email-already-in-use') {
        errMsg = "This email is already registered. If you already have an account, please click the \"Login\" tab above to sign in.";
      } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        errMsg = "Invalid email or password. Please verify your credentials and try again.";
      } else if (error.code === 'auth/weak-password') {
        errMsg = "Password is too weak. Please use a password of at least 6 characters.";
      } else if (error.code === 'auth/invalid-email') {
        errMsg = "Please enter a valid academic email address.";
      } else if (error.code === 'auth/too-many-requests') {
        errMsg = "Too many failed attempts. Access to this account has been temporarily disabled. Please try again later.";
      }
      setAuthError(errMsg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const togglePremium = async () => {
    if (!profile) return;
    const newPremiumStatus = !profile.isPremium;
    try {
      await updateDoc(doc(db, 'users', profile.uid), { isPremium: newPremiumStatus });
      await updateDoc(doc(db, 'profiles', profile.uid), { isPremium: newPremiumStatus });
      setProfile({ ...profile, isPremium: newPremiumStatus });
    } catch (error) {
      console.error("Error updating premium status:", error);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (needsVerification && user) {
    const handleCheckVerification = async () => {
      setCheckVerificationLoading(true);
      setAuthError(null);
      try {
        await user.reload();
        const updatedUser = auth.currentUser;
        if (updatedUser?.emailVerified) {
          setNeedsVerification(false);
          window.location.reload();
        } else {
          setAuthError("Email not verified yet. Please check your inbox (including spam folder) and click the link inside.");
        }
      } catch (err: any) {
        setAuthError(err.message || "Failed to check email verification status.");
      } finally {
        setCheckVerificationLoading(false);
      }
    };

    const handleResendEmail = async () => {
      setIsResending(true);
      setAuthError(null);
      try {
        await sendEmailVerification(user);
        setVerificationResent(true);
        setTimeout(() => setVerificationResent(false), 8000);
      } catch (err: any) {
        setAuthError(err.message || "Failed to resend verification email.");
      } finally {
        setIsResending(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#0A051D] flex flex-col items-center justify-center p-6 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-500/[0.05] rounded-full blur-[120px] -translate-y-1/3 translate-x-1/3 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-violet-500/[0.05] rounded-full blur-[100px] translate-y-1/3 -translate-x-1/3 pointer-events-none" />

        <div className="w-full max-w-md bg-[#160E35] p-10 rounded-[3rem] border border-indigo-500/10 shadow-2xl relative z-10 text-center space-y-8">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-indigo-500/10 rounded-[2rem] flex items-center justify-center text-indigo-400 border border-indigo-500/20 shadow-xl shadow-indigo-500/5 relative group">
              <div className="absolute inset-0 bg-indigo-500/5 rounded-[2rem] animate-pulse" />
              <ShoppingBag size={36} className="relative z-10 animate-pulse text-indigo-400" />
            </div>
          </div>

          <div className="space-y-3">
            <span className="text-[10px] font-black tracking-widest text-[#9F8EFF] bg-[#22174C] px-5 py-2 rounded-full border border-indigo-500/15 uppercase">Security Verification</span>
            <h2 className="text-3xl font-display font-black tracking-tight text-white mt-4">Verify Your Email</h2>
            <p className="text-slate-300 font-medium text-xs leading-relaxed">
              We have sent a professional verification link to:
            </p>
            <div className="bg-[#211746] py-2 px-4 rounded-xl border border-indigo-500/10 inline-block">
              <span className="text-amber-400 font-bold text-xs">{user.email}</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed max-w-xs mx-auto">
              Please open your mail box, click the link to verify your university affiliation, and then click below to enter.
            </p>
          </div>

          {authError && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 bg-rose-500/10 text-rose-300 text-xs font-bold rounded-2xl border border-rose-500/20"
            >
              {authError}
            </motion.div>
          )}

          {verificationResent && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 bg-emerald-500/10 text-emerald-300 text-xs font-bold rounded-2xl border border-emerald-500/20"
            >
              Verification email resent! Please check your spam folder too.
            </motion.div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleCheckVerification}
              disabled={checkVerificationLoading}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-95"
            >
              {checkVerificationLoading ? "Checking Status..." : "I have verified my email"}
            </button>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={handleResendEmail}
                disabled={isResending}
                className="flex-1 py-3 bg-[#241B4A] hover:bg-[#2C215A] text-[#9F8EFF] rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-500/10 transition-all text-center"
              >
                {isResending ? "Sending..." : "Resend Email"}
              </button>
              
              <button
                type="button"
                onClick={() => {
                  signOut(auth);
                  setNeedsVerification(false);
                }}
                className="flex-1 py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded-xl text-[10px] font-black uppercase tracking-widest border border-rose-500/15 transition-all text-center"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col md:flex-row bg-white overflow-hidden">
        {/* Left Side: Brand & Visuals */}
        <section className="hidden md:flex flex-1 relative bg-indigo-600 flex-col justify-center p-16 text-white overflow-hidden">
          {/* Animated Background Orbs */}
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              x: [0, 50, 0],
              y: [0, 30, 0]
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-20 -left-20 w-96 h-96 bg-indigo-500 rounded-full blur-[100px] opacity-40"
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.3, 1],
              x: [0, -40, 0],
              y: [0, -60, 0]
            }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
            className="absolute -bottom-20 -right-20 w-full h-96 bg-violet-600 rounded-full blur-[120px] opacity-30"
          />

          <div className="relative z-10 max-w-lg">
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-16 h-16 bg-white/10 backdrop-blur-xl rounded-2xl flex items-center justify-center mb-8 border border-white/20"
            >
              <ShoppingBag className="w-8 h-8 text-white" />
            </motion.div>

            <motion.h1 
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="text-7xl font-display font-black mb-6 tracking-tighter leading-[0.9]"
            >
              The New <br />
              <span className="text-indigo-200 italic font-medium">Standard</span> <br />
              of Campus <br />
              Trading.
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-xl text-indigo-100/80 mb-12 font-medium"
            >
              Join thousands of students buying, selling, and reusing items safely within your university gates.
            </motion.p>

            <div className="space-y-6">
              {[
                { icon: <ShieldCheck className="w-5 h-5" />, text: "Verified University Network", color: "bg-emerald-500" },
                { icon: <Leaf className="w-5 h-5" />, text: "Sustainable Eco-Impact Tracking", color: "bg-teal-500" },
                { icon: <Zap className="w-5 h-5" />, text: "Instant Campus Meets", color: "bg-amber-500" }
              ].map((item, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + (i * 0.1) }}
                  className="flex items-center gap-4 group"
                >
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110", item.color)}>
                    {item.icon}
                  </div>
                  <span className="font-bold text-sm tracking-wide">{item.text}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-8 left-16 right-16 flex justify-center items-center text-[10px] uppercase font-black tracking-[0.2em] text-white/30">
            <span>© 2026 Campus Grab Corporation</span>
          </div>
        </section>

        {/* Right Side: Auth Form */}
        <section className="flex-1 flex flex-col justify-center items-center p-8 bg-slate-50 relative">
          <div className="md:hidden absolute top-8 left-8 flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-display font-black text-slate-900">Campus Grab</span>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-sm"
          >
            <div className="text-center md:text-left mb-10">
              <h2 className="text-4xl font-black text-slate-900 mb-2 leading-tight">
                {authMode === 'login' ? 'Welcome Back' : 'Get Started'}
              </h2>
              <p className="text-slate-500 font-medium">Use your university credentials to continue.</p>
            </div>

            <div className="space-y-6">
              {/* Auth Mode Toggle */}
              <div className="flex bg-slate-200/50 p-1.5 rounded-2xl mb-8">
                <button 
                  onClick={() => setAuthMode('login')}
                  className={cn(
                    "flex-1 py-2.5 text-xs font-black uppercase tracking-widest rounded-xl transition-all",
                    authMode === 'login' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  Login
                </button>
                <button 
                  onClick={() => setAuthMode('signup')}
                  className={cn(
                    "flex-1 py-2.5 text-xs font-black uppercase tracking-widest rounded-xl transition-all",
                    authMode === 'signup' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  Join Now
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleEmailAuth} className="space-y-5">
                <AnimatePresence mode="wait">
                  {authMode === 'signup' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Full Name</label>
                      <input 
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm"
                        placeholder="John Doe"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {authMode === 'signup' && (
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Live On Campus?</label>
                    <div className="flex gap-3 bg-slate-50 p-1.5 rounded-[1.25rem] border border-slate-100">
                      <button
                        type="button"
                        onClick={() => setStudentType('hosteller')}
                        className={cn(
                          "flex-1 py-3 px-4 rounded-[1rem] text-xs font-bold transition-all flex items-center justify-center gap-2",
                          studentType === 'hosteller' 
                            ? "bg-white text-indigo-600 shadow-sm" 
                            : "text-slate-500 hover:bg-slate-100"
                        )}
                      >
                        <Package className="w-4 h-4" />
                        Hosteller
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudentType('day-scholar')}
                        className={cn(
                          "flex-1 py-3 px-4 rounded-[1rem] text-xs font-bold transition-all flex items-center justify-center gap-2",
                          studentType === 'day-scholar' 
                            ? "bg-white text-indigo-600 shadow-sm" 
                            : "text-slate-500 hover:bg-slate-100"
                        )}
                      >
                        <HomeIcon className="w-4 h-4" />
                        Day Scholar
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'signup' && (
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Select University / College</label>
                    <select
                      value={selectedCollegeId}
                      onChange={(e) => setSelectedCollegeId(e.target.value)}
                      className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm font-bold text-slate-700 text-sm"
                    >
                      {COLLEGES.map(college => (
                        <option key={college.id} value={college.id} className="font-bold text-slate-700">
                          {college.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Academic Email</label>
                  <input 
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm"
                    placeholder={authMode === 'signup' ? (COLLEGES.find(c => c.id === selectedCollegeId)?.placeholder || 'name@college.edu') : 'name@college.edu'}
                  />
                  {authMode === 'signup' && (
                    <p className="text-[9px] text-indigo-500 mt-2 ml-1 font-bold italic">
                      Must end with: {COLLEGES.find(c => c.id === selectedCollegeId)?.domains.map(d => `@${d}`).join(" / ")}
                    </p>
                  )}
                </div>
                
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Password</label>
                  <input 
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm"
                    placeholder="••••••••"
                  />
                </div>

                {authError && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-4 bg-red-50 text-red-600 text-[11px] font-bold rounded-2xl border border-red-100 flex items-center gap-3"
                  >
                    <div className="w-5 h-5 bg-red-100 rounded-lg flex items-center justify-center shrink-0">
                       <X className="w-3 h-3" />
                    </div>
                    {authError}
                  </motion.div>
                )}

                <button 
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-2xl font-bold transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 active:scale-[0.98]"
                >
                  {isLoggingIn ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <span>{authMode === 'login' ? 'Continue with Email' : 'Create Profile'}</span>
                  )}
                </button>
              </form>

              <p className="text-[10px] text-center text-slate-400 leading-relaxed max-w-[280px] mx-auto mt-8">
                By logging in, you agree to Campus Grab's <span className="underline cursor-pointer">Terms of Service</span> and <span className="underline cursor-pointer">Privacy Policy</span>. Only verified emails permitted.
              </p>
            </div>
          </motion.div>
        </section>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row relative lg:pl-[280px]">
        <NotificationPopup />
        {/* Desktop Sidebar - Re-designed to match image */}
        <nav className="hidden lg:flex fixed left-0 top-0 h-full w-[280px] bg-[#0A051D] flex-col items-center py-10 z-50 overflow-y-auto no-scrollbar scroll-smooth">
          {/* Logo Section */}
          <div className="flex flex-col items-center gap-1 mb-12 shrink-0">
            <div className="relative group">
              <div className="absolute inset-0 bg-amber-400/20 blur-xl rounded-full scale-150 animate-pulse" />
              <HomeIcon size={48} className="text-amber-400 relative z-10" strokeWidth={1.5} />
            </div>
            <h1 className="text-3xl font-display font-black text-white tracking-widest uppercase mt-2">
              CAMPUS <br />
              <span className="block -mt-2">GRAB</span>
            </h1>
            <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
              Apna Campus. Apni Deals.
            </p>
          </div>
          
          <div className="flex-1 w-full px-6 flex flex-col gap-2">
            <SidebarLink to="/" icon={<HomeIcon size={24} />} label="Home" active />
            <SidebarLink to="/explore" icon={<Compass size={24} />} label="Explore" />
            <div className="relative">
              <SidebarLink to="/chats" icon={<MessageSquare size={24} />} label="My Chats" />
              {unreadCount > 0 && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-lg">
                  {unreadCount}
                </div>
              )}
            </div>
            <SidebarLink to="/sell" icon={<PlusCircle size={24} />} label="Sell an Item" />
            <SidebarLink to="/orders" icon={<ShoppingBag size={24} />} label="My Orders" />
            <SidebarLink to="/saved" icon={<Heart size={24} />} label="Saved Items" />
            <SidebarLink to="/wallet" icon={<Wallet size={24} />} label="Wallet" />
            <SidebarLink to="/profile" icon={<UserIcon size={24} />} label="Profile" />
          </div>

          <div className="w-full px-6 mt-12 mb-8">
            {/* Grab Pro Promo Card */}
            <div className="bg-gradient-to-br from-indigo-800/40 to-indigo-950/60 p-6 rounded-[2rem] border border-indigo-500/30 relative overflow-hidden group">
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-400/10 rounded-full blur-3xl group-hover:bg-amber-400/20 transition-all" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-amber-400/10 rounded-lg flex items-center justify-center border border-amber-400/20">
                  <Sparkles size={16} className="text-amber-400" />
                </div>
                <span className="text-sm font-black text-white">Grab Pro</span>
              </div>
              <p className="text-[11px] font-medium text-slate-300 mb-6 leading-relaxed">
                Unlock extra features and boost visibility!
              </p>
              <button 
                onClick={togglePremium}
                className="w-full h-12 bg-white text-indigo-600 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:bg-amber-400 hover:text-slate-950 transition-all active:scale-95"
              >
                Upgrade Now <ArrowRight size={14} />
              </button>
            </div>

            <button 
              onClick={handleLogout} 
              className="flex items-center gap-4 w-full mt-10 px-4 text-slate-400 hover:text-white transition-all group"
            >
              <LogOut className="w-6 h-6 group-hover:-translate-x-1 transition-transform" />
              <span className="text-xs font-black uppercase tracking-widest">Logout</span>
            </button>
          </div>
        </nav>

        <div className="flex-1 flex flex-col min-h-screen relative overflow-x-hidden">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-xl border-b border-slate-100 px-4 md:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4 md:gap-8 grow max-w-4xl">
              <div className="relative group flex-1 max-w-md">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                  <Search size={18} className="text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                </div>
                <input 
                  type="text" 
                  placeholder="Search listings..." 
                  className="w-full bg-slate-100/50 border border-transparent focus:border-indigo-100 focus:bg-white p-2.5 pl-12 rounded-2xl text-xs font-medium transition-all outline-none"
                />
              </div>
              
              <nav className="hidden lg:flex items-center gap-1">
                <TopNavLink to="/explore" label="Explore" />
                <TopNavLink to="/" label="Marketplace" />
                <TopNavLink to="/freelance" label="Freelance" />
              </nav>
            </div>

            <div className="flex items-center gap-3 md:gap-6">
              <div className="hidden sm:flex items-center gap-3 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                <Leaf size={12} className="text-emerald-600" />
                <span className="text-[9px] font-black text-emerald-700 uppercase tracking-widest">Eco: {profile?.ecoImpactScore || 0}</span>
              </div>
              
              <div className="flex items-center gap-3 pl-4 md:pl-6 border-l border-slate-100">
                <div className="text-right hidden sm:block">
                  <div className="text-[10px] font-black text-slate-900 leading-none mb-1">{profile?.displayName}</div>
                  <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider leading-none">{profile?.studentType || 'Student'}</div>
                </div>
                <Link to="/profile" className="relative group">
                  <div className="w-8 md:w-10 h-8 md:h-10 rounded-xl bg-gradient-to-br from-indigo-100 to-slate-200 border border-slate-200 overflow-hidden group-hover:scale-105 transition-transform shrink-0">
                    {profile?.photoURL ? (
                      <img src={profile.photoURL} alt="Avatar" className="w-full h-full object-cover shadow-inner" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-indigo-50 text-indigo-600 font-bold text-xs">
                        {profile?.displayName?.charAt(0) || 'U'}
                      </div>
                    )}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full shadow-sm" />
                </Link>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="max-w-[1600px] w-full mx-auto p-4 md:p-8 flex-1">
          <Routes>
            <Route path="/" element={<MarketplacePage profile={profile} />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/events" element={<EventsPage profile={profile} />} />
            <Route path="/freelance" element={<FreelancePage profile={profile} />} />
            <Route path="/item/:id" element={<ItemDetailsPage profile={profile} />} />
            <Route path="/sell" element={<SellPage profile={profile} />} />
            <Route path="/bulk" element={<BulkListingPage profile={profile} />} />
            <Route path="/profile" element={<ProfilePage profile={profile} />} />
            <Route path="/orders" element={<div className="py-20 text-center text-slate-500 font-bold uppercase tracking-widest">My Orders (Coming Soon)</div>} />
            <Route path="/saved" element={<SavedItemsPage profile={profile} />} />
            <Route path="/wallet" element={<div className="py-20 text-center text-slate-500 font-bold uppercase tracking-widest">Wallet (Coming Soon)</div>} />
            <Route path="/settings" element={<SettingsPage profile={profile} />} />
            <Route path="/chats" element={<ChatListPage profile={profile} />} />
            <Route path="/chat/:id" element={<ChatRoomPage profile={profile} />} />
            <Route path="/edit/:id" element={<EditItemPage profile={profile} />} />
          </Routes>
        </main>
        
        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-4 left-0 w-full px-6 flex justify-between items-center h-20 z-50">
           <div className="flex-1 h-full bg-slate-900/90 backdrop-blur-2xl rounded-[2.5rem] border border-white/10 shadow-2xl flex items-center justify-around px-4">
              <MobileNavLink to="/explore" icon={<Rocket size={20} />} />
              <MobileNavLink to="/" icon={<ShoppingBag size={20} />} />
              <div className="relative -top-6">
                <Link to="/sell" className="w-14 h-14 bg-amber-400 rounded-[1.5rem] flex items-center justify-center shadow-2xl shadow-amber-400/20 text-slate-950 hover:scale-110 active:scale-95 transition-all">
                  <Plus className="w-7 h-7" />
                </Link>
              </div>
              <MobileNavLink to="/chats" icon={<MessageSquare size={20} />} />
              <MobileNavLink to="/profile" icon={<UserIcon size={20} />} />
           </div>
        </nav>

        <HelpChatbot />
        <InstallPrompt />
      </div>
    </div>
  </Router>
  );
}

function SidebarLink({ to, icon, label }: { to: string, icon: React.ReactNode, label: string, active?: boolean }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={cn(
        "flex items-center gap-5 px-6 py-4 rounded-2xl font-bold transition-all group",
        isActive 
          ? "bg-indigo-600 text-white shadow-xl shadow-indigo-600/20" 
          : "text-slate-400 hover:text-white hover:bg-white/5"
      )}
    >
      <span className={cn(
        "transition-transform group-hover:scale-110",
        isActive ? "text-white" : "text-slate-400 group-hover:text-amber-400"
      )}>{icon}</span>
      <span className="text-sm font-medium tracking-wide">{label}</span>
    </Link>
  );
}

function TopNavLink({ to, label }: { to: string, label: string }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={cn(
        "px-6 py-2 rounded-xl text-xs font-black uppercase tracking-[0.1em] transition-all",
        isActive 
          ? "bg-indigo-50 text-indigo-600 shadow-sm" 
          : "text-slate-500 hover:text-indigo-600 hover:bg-slate-50"
      )}
    >
      {label}
    </Link>
  );
}

function NavLink({ to, icon, label }: { to: string, icon: React.ReactNode, label: string }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link to={to} className="group relative flex flex-col items-center">
      <div className={cn(
        "p-4 rounded-2xl transition-all duration-300 relative z-10",
        isActive 
          ? "bg-indigo-600 text-white shadow-premium -translate-y-1" 
          : "text-slate-400 hover:bg-slate-50 hover:text-indigo-600"
      )}>
        {icon}
      </div>
      {isActive && (
        <motion.div 
          layoutId="nav-pill"
          className="absolute -right-1 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-indigo-600 rounded-l-full shadow-lg"
          transition={{ type: 'spring', bounce: 0.3, duration: 0.6 }}
        />
      )}
      <div className="absolute left-24 top-1/2 -translate-y-1/2 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all invisible group-hover:visible shadow-xl translate-x-1 outline-none pointer-events-none z-[100]">
        {label}
        <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45" />
      </div>
    </Link>
  );
}

function MobileNavLink({ to, icon }: { to: string, icon: React.ReactNode }) {
  return (
    <Link to={to} className="p-3 text-slate-400 hover:text-indigo-600 transition-all">
      {icon}
    </Link>
  );
}
