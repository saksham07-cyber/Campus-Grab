import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp,
  updateDoc,
  increment,
  runTransaction 
} from 'firebase/firestore';
import { db } from '../firebase';
import { FreelancePost, UserProfile } from '../types';
import { Briefcase, Search, Plus, Clock, MessageSquare, Send, User, BadgeCheck, AlertTriangle, CheckCircle2, Play, Eye, Sparkles, Shield, Lock, CreditCard, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../lib/date-utils';
import SafetyCard from '../components/SafetyCard';
import AlertModal from '../components/AlertModal';
import WatermarkedDeliverable from '../components/WatermarkedDeliverable';
import { cn } from '../lib/utils';

export default function FreelancePage({ profile }: { profile: UserProfile | null }) {
  const [posts, setPosts] = useState<FreelancePost[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState('Design');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedPostForSubmit, setSelectedPostForSubmit] = useState<FreelancePost | null>(null);
  const [submitLink, setSubmitLink] = useState('');
  const [submitNotes, setSubmitNotes] = useState('');
  const [alert, setAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });

  useEffect(() => {
    const q = query(collection(db, 'freelance'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FreelancePost)));
    });
    return () => unsubscribe();
  }, []);

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    
    if (!profile) {
      setAlert({
        show: true,
        title: "Profile Not Loaded",
        message: "Your profile information is still loading or could not be found. Please wait a moment and try again."
      });
      return;
    }

    setIsSubmitting(true);

    try {
      await addDoc(collection(db, 'freelance'), {
        clientUid: profile.uid,
        clientName: profile.displayName,
        title,
        description,
        budget: Number(budget),
        deadline,
        category,
        status: 'open',
        paymentStatus: 'pending',
        isEscrowActive: false,
        createdAt: serverTimestamp()
      });
      setShowAddModal(false);
      setTitle(''); setDescription(''); setBudget(''); setDeadline('');
      setAlert({
        show: true,
        title: "Success!",
        message: "Your gig has been posted successfully."
      });
    } catch (error: any) {
      console.error("Error adding freelance post:", error);
      setAlert({
        show: true,
        title: "Posting Failed",
        message: error.message || "Something went wrong while posting your gig. Please check your connection and try again."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const startChat = async (post: FreelancePost) => {
    if (!profile) {
      setAlert({
        show: true,
        title: "Login Required",
        message: "You must be logged in to chat with other students."
      });
      return;
    }
    
    // Determine who the other person is
    let otherUid = '';
    if (profile.uid === post.clientUid) {
      // I am the client, I want to talk to the freelancer (if assigned)
      if (!post.assignedTo) {
         setAlert({
           show: true,
           title: "No Freelancer Assigned",
           message: "You can talk to freelancers once they apply or you assign them."
         });
         return;
      }
      otherUid = post.assignedTo;
    } else {
      // I am a freelancer, I want to talk to the client
      otherUid = post.clientUid;
    }

    if (!otherUid || otherUid === profile.uid) return;

    // Standard chat room ID logic
    const participants = [profile.uid, otherUid].sort();
    const chatId = `${participants[0]}_${participants[1]}_freelance_${post.id}`;
    
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);

    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        participants,
        itemId: post.id,
        itemType: 'freelance',
        lastMessage: `Inquiry about: ${post.title}`,
        updatedAt: serverTimestamp()
      });
    }

    navigate(`/chat/${chatId}`);
  };

  const handleAssignMe = async (post: FreelancePost) => {
    if (!profile || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'freelance', post.id), {
        status: 'in-progress',
        assignedTo: profile.uid,
        assignedToName: profile.displayName
      });
      setAlert({
        show: true,
        title: "Gig Claimed",
        message: "You've successfully claimed this gig. You can now start working on it!"
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPostForSubmit || !submitLink || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'freelance', selectedPostForSubmit.id), {
        status: 'under-review',
        submittedWorkUrl: submitLink,
        submissionNotes: submitNotes
      });
      
      setShowSubmitModal(false);
      setSubmitLink('');
      setSubmitNotes('');
      setSelectedPostForSubmit(null);
      
      setAlert({
        show: true,
        title: "Work Submitted!",
        message: "Your work has been submitted with a protection watermark. The client can view the preview but needs to release funds to unlock the full quality."
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFundEscrow = async (post: FreelancePost) => {
    if (!profile || isSubmitting) return;
    
    const confirm = window.confirm(`Deposit ₹${post.budget} into CampusGrab Escrow? The funds will be held securely until you approve the final work.`);
    if (!confirm) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'freelance', post.id), {
        isEscrowActive: true,
        paymentStatus: 'funded'
      });
      setAlert({
        show: true,
        title: "Escrow Funded!",
        message: `₹${post.budget} is now held in escrow. The freelancer can now see that you have funded the project.`
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveWork = async (post: FreelancePost) => {
    if (!profile || isSubmitting) return;

    if (post.paymentStatus !== 'funded') {
      setAlert({
        show: true,
        title: "Payment Required",
        message: "You must fund the escrow before you can release the payment and unlock the work."
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await runTransaction(db, async (transaction) => {
        const freelanceRef = doc(db, 'freelance', post.id);
        const profileRef = doc(db, 'profiles', post.assignedTo!);

        transaction.update(freelanceRef, {
          status: 'completed',
          paymentStatus: 'released'
        });

        transaction.update(profileRef, {
          totalEarnings: increment(post.budget)
        });
      });

      setAlert({
        show: true,
        title: "Payment Released",
        message: "The funds have been sent to the freelancer and the work is now fully unlocked!"
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReportPost = async (post: FreelancePost) => {
    if (!profile || isReporting) return;
    setIsReporting(true);
    try {
      await addDoc(collection(db, 'reports'), {
        itemId: post.id,
        itemTitle: post.title,
        reportedByUid: profile.uid,
        reportedByName: profile.displayName,
        createdAt: serverTimestamp(),
        type: 'freelance'
      });
      setAlert({
        show: true,
        title: "Gig Flagged",
        message: "Thank you for helping keep the campus safe. We will investigate this post immediately."
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsReporting(false);
    }
  };

  const filteredPosts = posts.filter(p => 
    p.title.toLowerCase().includes(search.toLowerCase()) || 
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 min-h-screen bg-slate-50/50 pb-24">
      {/* Subtle Page Background Gradient */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-slate-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
      </div>

      {/* Hero Header */}
      <section className="relative z-10 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-8 md:p-16 text-white shadow-2xl shadow-indigo-100">
        {/* Background Image Overlay */}
        <div className="absolute inset-0 opacity-20 mix-blend-overlay z-0">
          <img 
            src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80" 
            alt="Freelance" 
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
             <Briefcase className="w-10 h-10 text-white" />
           </motion.div>
           <motion.div 
             animate={{ y: [0, 20, 0] }}
             transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
             className="w-32 h-32 bg-indigo-500/20 backdrop-blur-3xl rounded-full border border-white/20 flex items-center justify-center rotate-12 -translate-x-8"
           >
             <CodeIcon size={48} />
           </motion.div>
        </div>

        <div className="relative z-10 max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-full text-xs font-bold mb-6 border border-white/10 text-white"
          >
            <Briefcase className="w-4 h-4 text-indigo-400" />
            <span>Monetize your campus skills</span>
          </motion.div>
          
          <h2 className="text-5xl md:text-7xl font-display font-black mb-6 leading-[1] tracking-tight">
            Campus <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white text-3xl md:text-5xl font-sans italic font-medium">Freelance Gigs.</span>
          </h2>
          
          <p className="text-slate-400 mb-10 text-lg md:text-xl font-medium opacity-90 leading-relaxed max-w-xl">
            Connect with students needing services or offer your expert skills to earn within your campus.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <button 
              onClick={() => setShowAddModal(true)}
              className="px-8 py-5 bg-white text-indigo-900 rounded-2xl font-black uppercase tracking-widest text-xs transition-all hover:bg-slate-50 flex items-center justify-center gap-3 active:scale-95 shadow-xl"
            >
              <Plus className="w-5 h-5 text-indigo-600" />
              <span>Post a Need</span>
            </button>
            <div className="relative flex-1">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5" />
              <input 
                type="text"
                placeholder="Search gigs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-14 pr-4 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 backdrop-blur-xl transition-all shadow-inner"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Container for content with consistent inner padding */}
      <div className="max-w-7xl mx-auto px-8 space-y-12 relative z-10">
        {/* Safety Card */}
        <SafetyCard />

        {/* Filter Bar Upgrade */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white p-4 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50">
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
            {['All Gigs', 'Design', 'Coding', 'Writing', 'Marketing'].map(cat => (
              <button 
                key={cat}
                className="px-6 py-3 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 hover:text-indigo-600 transition-all whitespace-nowrap"
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-slate-400">
             <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-full border border-slate-100 italic font-medium text-xs">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Sort by Budget (High-Low)</span>
             </div>
          </div>
        </div>

      {/* Gigs List */}
      <section className="space-y-4">
        {filteredPosts.map((post) => (
          <motion.div
            key={post.id}
            layout
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="group bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 hover:shadow-2xl transition-all duration-300 hover:border-indigo-100"
          >
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-3">
                <span className={cn(
                  "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest",
                  post.status === 'open' ? "bg-indigo-50 text-indigo-600" :
                  post.status === 'in-progress' ? "bg-amber-50 text-amber-600" :
                  post.status === 'under-review' ? "bg-purple-50 text-purple-600" :
                  "bg-emerald-50 text-emerald-600"
                )}>
                  {post.status.replace('-', ' ')}
                </span>
                <span className="px-3 py-1 bg-slate-50 text-slate-400 rounded-lg text-[10px] font-black uppercase tracking-widest">{post.category}</span>
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Due: {formatDate(post.deadline)}</span>
                </div>
              </div>
              
              <div>
                <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight group-hover:text-indigo-600 transition-colors">{post.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed line-clamp-2 max-w-2xl">{post.description}</p>
              </div>

              {post.assignedTo && (
                <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl w-fit border border-slate-100">
                  <Play className="w-3 h-3 text-emerald-500 fill-emerald-500" />
                  <span className="text-[10px] font-black text-slate-400 uppercase">Freelancer:</span>
                  <span className="text-xs font-bold text-slate-700">{post.assignedToName}</span>
                </div>
              )}

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                   <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                     <User className="w-4 h-4 text-slate-400" />
                   </div>
                   <span className="text-xs font-bold text-slate-700">{post.clientName}</span>
                   <BadgeCheck className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="w-1 h-1 rounded-full bg-slate-200" />
                <span className="text-xs text-slate-400 font-medium">Posted {formatDate(post.createdAt)}</span>
              </div>
            </div>

              <div className="flex flex-col items-start md:items-end w-full space-y-3">
                <div className="flex flex-col items-start md:items-end w-full">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Budget</span>
                  <div className="text-3xl font-black text-indigo-600">₹{post.budget}</div>
                </div>

                {/* Status-based Actions */}
                {post.status === 'open' && profile?.uid !== post.clientUid && (
                  <button 
                    onClick={() => handleAssignMe(post)}
                    className="w-full py-4 px-8 bg-emerald-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/20"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Apply & Start
                  </button>
                )}

                {post.status === 'in-progress' && profile?.uid === post.assignedTo && (
                  <button 
                    onClick={() => {
                      setSelectedPostForSubmit(post);
                      setShowSubmitModal(true);
                    }}
                    className="w-full py-4 px-8 bg-indigo-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/20"
                  >
                    <Send className="w-4 h-4" />
                    Submit Work
                  </button>
                )}

                {post.status === 'under-review' && profile?.uid === post.clientUid && (
                  <div className="w-full space-y-6">
                    <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 mb-4">
                      <div className="flex items-center gap-3 text-indigo-600 mb-2">
                        <Lock className="w-5 h-5" />
                        <span className="text-sm font-black uppercase tracking-widest">Escrow Protection Active</span>
                      </div>
                      <p className="text-xs text-indigo-500 font-medium leading-relaxed">
                        The work below is watermarked for your protection. Fund the escrow to unlock the original high-resolution version.
                      </p>
                    </div>

                    {post.submittedWorkUrl && (
                      <WatermarkedDeliverable 
                        url={post.submittedWorkUrl}
                        isPaid={post.paymentStatus === 'released'}
                        onPay={() => post.paymentStatus === 'funded' ? handleApproveWork(post) : handleFundEscrow(post)}
                        title={post.title}
                        budget={post.budget}
                      />
                    )}

                    {!post.submittedWorkUrl && (
                      <div className="text-center p-8 bg-slate-50 rounded-3xl border border-slate-100">
                        <Loader2 className="animate-spin w-8 h-8 text-slate-300 mx-auto mb-4" />
                        <p className="text-sm font-bold text-slate-500">Waiting for deliverables...</p>
                      </div>
                    )}
                  </div>
                )}

                {profile?.uid !== post.clientUid && (post.status === 'open' || post.status === 'in-progress' || post.status === 'under-review') && (
                  <button 
                    onClick={() => startChat(post)}
                    className="w-full py-4 px-8 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-200"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Discuss
                  </button>
                )}

                {post.status === 'completed' && (
                  <div className="w-full py-4 px-8 bg-emerald-50 text-emerald-600 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 border border-emerald-100">
                    <CheckCircle2 className="w-4 h-4" />
                    Gig Completed
                  </div>
                )}
                
                <button 
                  onClick={() => handleReportPost(post)}
                  className="w-full text-[10px] font-black text-slate-400 hover:text-red-500 uppercase tracking-widest transition-colors flex items-center gap-1 justify-center pt-2"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Report Problem
                </button>
              </div>
          </motion.div>
        ))}
      </section>

      {/* Modals */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl p-8 overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-black text-slate-900 tracking-tight">Need a Service</h2>
                  <p className="text-slate-500 text-sm font-medium">Describe your requirement to campus freelancers.</p>
                </div>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-slate-100 transition-all"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              <form onSubmit={handleAddPost} className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Gig Title</label>
                  <input 
                    required
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="e.g. Logo Design for Society, Data Entry..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Detailed Description</label>
                  <textarea 
                    required
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    rows={4}
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                    placeholder="Describe specific tasks, tools required, etc."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Category</label>
                    <select 
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                    >
                      <option>Design</option>
                      <option>Coding</option>
                      <option>Writing</option>
                      <option>Academic</option>
                      <option>Photography</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Budget (₹)</label>
                    <input 
                      type="number"
                      required
                      value={budget}
                      onChange={e => setBudget(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="e.g. 500"
                    />
                  </div>
                </div>

                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Deadline</label>
                   <input 
                     type="date"
                     required
                     value={deadline}
                     onChange={e => setDeadline(e.target.value)}
                     className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                   />
                </div>

                <div className="p-6 bg-indigo-50 rounded-3xl border border-indigo-100 flex items-start gap-4">
                   <Shield className="w-6 h-6 text-indigo-600 mt-1" />
                   <div>
                     <p className="text-sm font-black text-indigo-900 uppercase tracking-widest mb-1">Secure Escrow</p>
                     <p className="text-xs text-indigo-600/70 font-medium leading-relaxed">
                       Payments are held in CampusGrab Escrow and only released when you approve the final work.
                     </p>
                   </div>
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-2xl font-bold transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3"
                >
                  {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Send className="w-5 h-5" />}
                  Post Gig Request
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {showSubmitModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSubmitModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl p-8"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-black text-slate-900 tracking-tight">Submit Work</h2>
                  <p className="text-slate-500 text-sm font-medium">Your work will be watermarked until payment is released.</p>
                </div>
                <button 
                  onClick={() => setShowSubmitModal(false)}
                  className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-slate-100 transition-all"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              <form onSubmit={handleSubmitWork} className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Work Link (Image, Drive, GitHub)</label>
                  <div className="relative">
                    <input 
                      required
                      value={submitLink}
                      onChange={e => setSubmitLink(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all pl-12"
                      placeholder="https://..."
                    />
                    <Sparkles className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400 w-5 h-5" />
                  </div>
                  <p className="mt-2 text-[10px] text-slate-400 font-bold uppercase leading-relaxed">
                    Tip: Use direct image links for the best preview experience.
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Notes for Client (Optional)</label>
                  <textarea 
                    value={submitNotes}
                    onChange={e => setSubmitNotes(e.target.value)}
                    rows={3}
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                    placeholder="Anything the client should know?"
                  />
                </div>

                <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100 flex items-start gap-4">
                   <Lock className="w-6 h-6 text-amber-600 mt-1" />
                   <div>
                     <p className="text-sm font-black text-amber-900 uppercase tracking-widest mb-1">Watermark Active</p>
                     <p className="text-xs text-amber-600/70 font-medium leading-relaxed">
                       Our system will automatically add a "CAMPUSGRAB PROTECTED" overlay to your work. The full version will be released once the client clicks "Approve".
                     </p>
                   </div>
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3"
                >
                  {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Send className="w-5 h-5" />}
                  Submit Deliverable
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AlertModal 
        isOpen={alert.show}
        title={alert.title}
        message={alert.message}
        onClose={() => setAlert({ ...alert, show: false })}
      />
      </div>
    </div>
  );
}

function CodeIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-white">
      <polyline points="16 18 22 12 16 6"></polyline>
      <polyline points="8 6 2 12 8 18"></polyline>
    </svg>
  );
}

function PaletteIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-white">
      <circle cx="13.5" cy="6.5" r=".5"></circle>
      <circle cx="17.5" cy="10.5" r=".5"></circle>
      <circle cx="8.5" cy="7.5" r=".5"></circle>
      <circle cx="6.5" cy="12.5" r=".5"></circle>
      <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z"></path>
    </svg>
  );
}
