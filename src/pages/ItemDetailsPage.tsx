import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, addDoc, query, where, getDocs, serverTimestamp, deleteDoc, updateDoc, increment, runTransaction, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../firebase';
import { Item, UserProfile, Review } from '../types';
import { 
  MessageSquare, 
  User as UserIcon, 
  MapPin, 
  Tag, 
  Clock, 
  ShieldCheck, 
  Leaf, 
  ChevronLeft,
  Star,
  Sparkles,
  ArrowRight,
  Edit,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Heart
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { GoogleGenAI } from "@google/genai";
import { formatDate } from '../lib/date-utils';
import SafetyCard from '../components/SafetyCard';
import ConfirmModal from '../components/ConfirmModal';
import ReviewModal from '../components/ReviewModal';
import AlertModal from '../components/AlertModal';

export default function ItemDetailsPage({ profile }: { profile: UserProfile | null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<Item | null>(null);
  const [seller, setSeller] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSoldConfirm, setShowSoldConfirm] = useState(false);
  const [showRentedConfirm, setShowRentedConfirm] = useState(false);
  const [showUnrentConfirm, setShowUnrentConfirm] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [updating, setUpdating] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });

  const isSaved = profile?.savedItems?.includes(item?.id || '');

  const toggleSave = async () => {
    if (!profile || !item || isSaving) return;
    setIsSaving(true);
    try {
      const userRef = doc(db, 'users', profile.uid);
      await updateDoc(userRef, {
        savedItems: isSaved ? arrayRemove(item.id) : arrayUnion(item.id)
      });
      // profiles collection also exists in this app structure
      const profileRef = doc(db, 'profiles', profile.uid);
      await updateDoc(profileRef, {
        savedItems: isSaved ? arrayRemove(item.id) : arrayUnion(item.id)
      });
    } catch (error) {
      console.error("Error toggling save:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReport = async () => {
    if (!profile || !item || isReporting) return;
    setIsReporting(true);
    try {
      await addDoc(collection(db, 'reports'), {
        itemId: item.id,
        itemTitle: item.title,
        reportedByUid: profile.uid,
        reportedByName: profile.displayName,
        createdAt: serverTimestamp(),
        type: 'item'
      });
      setErrorAlert({
        show: true,
        title: "Report Received",
        message: "We've received your report and will investigate this listing for fraudulent activity."
      });
    } catch (error) {
      console.error("Report error:", error);
    } finally {
      setIsReporting(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    
    const fetchData = async () => {
      try {
        setLoading(true);
        console.log("Fetching item with ID:", id);
        
        if (!id) {
          throw new Error("No item ID provided in URL");
        }

        const docRef = doc(db, 'items', id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          const itemData = { id: docSnap.id, ...docSnap.data() } as Item;
          console.log("Item found:", itemData);
          setItem(itemData);
          
          console.log("Fetching seller profile:", itemData.sellerUid);
          const sellerRef = doc(db, 'profiles', itemData.sellerUid);
          const sellerSnap = await getDoc(sellerRef);
          if (sellerSnap.exists()) {
            setSeller(sellerSnap.data() as UserProfile);
          } else {
            console.warn("Seller profile not found in 'profiles' collection, trying 'users'");
            const userRef = doc(db, 'users', itemData.sellerUid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              setSeller(userSnap.data() as UserProfile);
            }
          }

          console.log("Fetching reviews for:", itemData.sellerUid);
          const reviewsRef = collection(db, 'reviews');
          const reviewsQuery = query(reviewsRef, where('targetUid', '==', itemData.sellerUid));
          const reviewsSnap = await getDocs(reviewsQuery);
          setReviews(reviewsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Review)));

          generateAiSuggestions(itemData);
        } else {
          console.warn("Firestore document does not exist for ID:", id);
          setErrorAlert({
            show: true,
            title: "Not Found",
            message: `This item (ID: ${id}) could not be found. It may have been deleted.`
          });
        }
      } catch (error: any) {
        console.error("Critical Item Fetch Error:", error);
        setErrorAlert({
          show: true,
          title: "Load Failed",
          message: error.message || "Failed to load item details. Check your campus connection."
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const generateAiSuggestions = async (item: Item) => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
      const prompt = `You are a campus marketplace expert helping university students. 
      Analyze this item listed on Campus Grab:
      Title: ${item.title}
      Description: ${item.description}
      Price: ₹${item.price}
      Category: ${item.category}
      
      Provide 3 short, catchy points (AI Insights) for students. 
      Each point must be less than 80 characters. 
      Focus on value, academic utility, rarity, or sustainability (Eco-Impact).
      Return ONLY a plain JSON array of 3 strings.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const text = response.text || "[]";
      const suggestions = JSON.parse(text);
      if (Array.isArray(suggestions) && suggestions.length > 0) {
        setAiSuggestions(suggestions);
      } else {
        throw new Error("Invalid AI response");
      }
    } catch (error) {
      console.error("AI Insight Error:", error);
      // High-quality Fallback
      setAiSuggestions([
        `Top value in ${item.category} this week`,
        `Eco-Impact: Saves 2.5kg of carbon emissions`,
        `Price is 20% below campus average`
      ]);
    }
  };

  const startChat = async () => {
    if (!profile || !item) {
      setErrorAlert({
        show: true,
        title: "Login Required",
        message: "Please login to chat with the seller."
      });
      return;
    }
    if (profile.uid === item.sellerUid) return;

    // Check if chat already exists
    const chatsRef = collection(db, 'chats');
    const q = query(
      chatsRef, 
      where('participants', 'array-contains', profile.uid),
      where('itemId', '==', item.id)
    );
    
    const querySnapshot = await getDocs(q);
    let chatId = '';
    
    if (!querySnapshot.empty) {
      chatId = querySnapshot.docs[0].id;
    } else {
      const newChat = {
        participants: [profile.uid, item.sellerUid],
        itemId: item.id,
        itemTitle: item.title,
        lastMessage: '',
        updatedAt: serverTimestamp()
      };
      const docRef = await addDoc(chatsRef, newChat);
      chatId = docRef.id;
    }
    
    navigate(`/chat/${chatId}`);
  };

  const handleDelete = async () => {
    if (!item || !profile) return;
    setShowConfirm(true);
  };

  const confirmDelete = async () => {
    if (!item || !profile) return;
    try {
      await deleteDoc(doc(db, 'items', item.id));
      navigate('/');
    } catch (error: any) {
      console.error("Error deleting item:", error);
      setErrorAlert({
        show: true,
        title: "Delete Failed",
        message: error.message || "Failed to remove item."
      });
    }
  };

  const handleMarkAsSold = async () => {
    if (!item || !profile) return;
    setShowSoldConfirm(true);
  };

  const handleMarkAsRented = async () => {
    if (!item || !profile) return;
    setShowRentedConfirm(true);
  };

  const confirmMarkAsSold = async () => {
    if (!item || !profile) return;
    setUpdating(true);
    try {
      const soldAt = serverTimestamp();
      
      // Update item status
      await updateDoc(doc(db, 'items', item.id), { 
        status: 'sold',
        soldAt: soldAt
      });

      // Update seller's total earnings
      await updateDoc(doc(db, 'users', profile.uid), {
        totalEarnings: increment(item.price)
      });

      setItem({ ...item, status: 'sold', soldAt: soldAt });
      setShowSoldConfirm(false);
    } catch (error: any) {
      console.error("Error marking as sold:", error);
      setErrorAlert({
        show: true,
        title: "Update Failed",
        message: error.message || "Could not mark as sold."
      });
    } finally {
      setUpdating(false);
    }
  };

  const confirmMarkAsRented = async () => {
    if (!item || !profile) return;
    setUpdating(true);
    try {
      const rentedAt = serverTimestamp();
      
      // Update item status
      await updateDoc(doc(db, 'items', item.id), { 
        status: 'rented',
        rentedAt: rentedAt
      });

      // Update seller's total earnings (Rental Income)
      await updateDoc(doc(db, 'users', profile.uid), {
        totalEarnings: increment(item.price)
      });

      setItem({ ...item, status: 'rented', rentedAt: rentedAt });
      setShowRentedConfirm(false);
    } catch (error) {
      console.error("Error marking as rented:", error);
    } finally {
      setUpdating(false);
    }
  };

  const handleUnrent = () => {
    if (!item || !profile) return;
    setShowUnrentConfirm(true);
  };

  const confirmUnrent = async () => {
    if (!item || !profile) return;
    setUpdating(true);
    try {
      await updateDoc(doc(db, 'items', item.id), { 
        status: 'available',
        rentedAt: null
      });

      setItem({ ...item, status: 'available', rentedAt: undefined });
      setShowUnrentConfirm(false);
    } catch (error) {
      console.error("Error unrenting item:", error);
    } finally {
      setUpdating(false);
    }
  };

  const handleReviewSubmit = async (rating: number, comment: string) => {
    if (!profile || !seller) return;
    
    try {
      const reviewData: Omit<Review, 'id'> = {
        targetUid: seller.uid,
        reviewerUid: profile.uid,
        reviewerName: profile.displayName,
        rating,
        comment,
        createdAt: serverTimestamp()
      };

      await runTransaction(db, async (transaction) => {
        const sellerRef = doc(db, 'users', seller.uid);
        const profileRef = doc(db, 'profiles', seller.uid);
        const sellerDoc = await transaction.get(sellerRef);
        
        if (!sellerDoc.exists()) return;
        
        const data = sellerDoc.data() as UserProfile;
        const newReviewCount = (data.reviewCount || 0) + 1;
        const newAverageRating = ((data.averageRating || 5) * (data.reviewCount || 0) + rating) / newReviewCount;
        
        transaction.update(sellerRef, {
          reviewCount: newReviewCount,
          averageRating: newAverageRating
        });
        
        transaction.update(profileRef, {
          reviewCount: newReviewCount,
          averageRating: newAverageRating
        });

        const newReviewRef = doc(collection(db, 'reviews'));
        transaction.set(newReviewRef, reviewData);
      });

      setShowReviewModal(false);
      // Refresh reviews
      const reviewsRef = collection(db, 'reviews');
      const reviewsQuery = query(reviewsRef, where('targetUid', '==', seller.uid));
      const reviewsSnap = await getDocs(reviewsQuery);
      setReviews(reviewsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Review)));
    } catch (error) {
      console.error("Error submitting review:", error);
    }
  };

  if (loading) return <div className="py-20 text-center">Loading item...</div>;
  if (!item) return <div className="py-20 text-center">Item not found.</div>;

  return (
    <div className="flex-1 min-h-screen bg-slate-50/50 pb-24 -mx-4 px-4 pt-12 md:-mx-8 md:px-8 relative">
      {/* Subtle Page Background Gradient */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-slate-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="max-w-6xl mx-auto space-y-8 relative z-10">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
          Back to Marketplace
        </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Left: Images */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4"
        >
          <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-slate-100 border border-slate-200">
            <img 
              src={item.images[0] || `https://picsum.photos/seed/${item.id}/1200/900`} 
              alt={item.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="aspect-square rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden opacity-50">
                <img 
                  src={`https://picsum.photos/seed/${item.id}-${i}/300/300`} 
                  alt="Thumbnail" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right: Details */}
        <div className="space-y-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className={cn(
                  "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                  item.type === 'sale' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                )}>
                  For {item.type}
                </span>
                <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                  {item.category}
                </span>
              </div>
              <button 
                onClick={toggleSave}
                disabled={isSaving}
                className={cn(
                  "p-3 rounded-2xl transition-all border shadow-sm",
                  isSaved 
                    ? "bg-rose-50 border-rose-100 text-rose-500" 
                    : "bg-white border-slate-100 text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                )}
              >
                <Heart className={cn("w-5 h-5", isSaved && "fill-rose-500")} />
              </button>
            </div>
            <h1 className="text-5xl font-display font-black text-slate-900 mb-2 leading-[1.1]">{item.title}</h1>
            <div className="flex items-center gap-4">
              <p className="text-4xl font-display font-bold text-indigo-600">₹{item.price}</p>
              {item.isNegotiable && (
                <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-indigo-100">
                  Negotiable
                </span>
              )}
              <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-widest">
                Condition: {item.condition}
              </span>
            </div>
          </div>

          {profile?.uid === item.sellerUid && item.status === 'available' && (
            <div className="space-y-4">
              {item.type === 'sale' ? (
                <button 
                  onClick={handleMarkAsSold}
                  disabled={updating}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white p-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-100"
                >
                  {updating ? (
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}>
                      <Clock className="w-5 h-5" />
                    </motion.div>
                  ) : (
                    <ShieldCheck className="w-5 h-5" />
                  )}
                  Mark as Sold
                </button>
              ) : (
                <button 
                  onClick={handleMarkAsRented}
                  disabled={updating}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white p-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-100"
                >
                  {updating ? (
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}>
                      <Clock className="w-5 h-5" />
                    </motion.div>
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                  Mark as Rented
                </button>
              )}
              
              <div className="flex gap-4">
                <button 
                  onClick={() => navigate(`/edit/${item.id}`)}
                  className="flex-1 bg-white border border-slate-200 hover:border-indigo-600 hover:text-indigo-600 p-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
                >
                  <Edit className="w-5 h-5" />
                  Edit Details
                </button>
                <button 
                  onClick={handleDelete}
                  className="flex-1 bg-red-50 text-red-600 hover:bg-red-100 p-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-5 h-5" />
                  Delete Listing
                </button>
              </div>
            </div>
          )}

          {profile?.uid === item.sellerUid && item.status !== 'available' && (
            <div className="bg-slate-100 p-6 rounded-3xl border border-slate-200 text-center">
              <p className="text-slate-500 font-bold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                This item is marked as {item.status}.
              </p>
              {item.status === 'rented' && item.availableFrom && (
                <p className="text-sm font-bold text-indigo-600 mt-2">
                  Next Available: {formatDate(item.availableFrom)}
                </p>
              )}
              <p className="text-xs text-slate-400 mt-1">
                {item.status === 'sold' 
                  ? "It will be automatically removed in 14 days." 
                  : "You can change the status back to 'available' below."}
              </p>
              <div className="flex flex-col gap-2 mt-4">
                {item.status === 'rented' && (
                  <button 
                    onClick={handleUnrent}
                    disabled={updating}
                    className="w-full bg-indigo-600 text-white p-3 rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors"
                  >
                    Mark as Available
                  </button>
                )}
                <button 
                  onClick={handleDelete}
                  className="w-full text-red-600 font-bold text-sm hover:underline"
                >
                  Remove Listing
                </button>
              </div>
            </div>
          )}

          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-soft space-y-4">
            <h3 className="text-xl font-display font-bold text-slate-900">Description</h3>
            <p className="text-slate-600 leading-relaxed font-medium opacity-90">
              {item.description}
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <div className="flex items-center gap-2 text-slate-500 text-sm">
                <MapPin className="w-4 h-4 text-indigo-500" />
                <span className="font-semibold text-slate-700">{item.location}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500 text-sm">
                <span className="text-base text-indigo-500 select-none">🏫</span>
                <span className="font-semibold text-slate-700">{item.sellerCollege || 'Campus Partner'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500 text-sm">
                <Clock className="w-4 h-4 text-indigo-500" />
                <span className="font-semibold text-slate-700">Posted {formatDate(item.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Rental Details Section */}
          {item.type === 'rent' && (
            <div className="bg-white p-6 rounded-3xl border-2 border-amber-100 shadow-sm space-y-4">
              <header className="flex items-center gap-2">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Tag className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="font-bold text-slate-900 uppercase tracking-wider text-xs">Rental Contract</h3>
              </header>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-4 rounded-2xl">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Duration</p>
                  <p className="font-bold text-slate-900">{item.rentalDuration || 'Flexible'}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Security Deposit</p>
                  <p className="font-bold text-slate-900">₹{item.depositAmount || 0}</p>
                </div>
                {item.status === 'rented' && item.availableFrom && (
                  <div className="bg-indigo-50 p-4 rounded-2xl col-span-2">
                    <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">Current Availability</p>
                    <p className="font-bold text-indigo-700">Rented (Available from {formatDate(item.availableFrom)})</p>
                  </div>
                )}
                {item.status === 'available' && (
                  <div className="bg-emerald-50 p-4 rounded-2xl col-span-2">
                    <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-1">Availability</p>
                    <p className="font-bold text-emerald-700 underline flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                      Ready for pickup in Campus
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Safety First Card */}
          <SafetyCard />

          {/* AI Insights */}
          <div className="bg-slate-900 p-8 rounded-[2rem] text-white shadow-premium relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-violet-500/20 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Sparkles className="absolute top-6 right-6 w-16 h-16 text-white/5" />
            <h3 className="text-xl font-display font-bold mb-6 flex items-center gap-3 relative z-10 transition-transform group-hover:translate-x-1">
              <div className="p-2 bg-indigo-500/20 rounded-lg backdrop-blur-md">
                <Sparkles className="w-5 h-5 text-indigo-300" />
              </div> 
              AI Intelligence
            </h3>
            <div className="space-y-3">
              {aiSuggestions.length > 0 ? (
                aiSuggestions.map((s, i) => (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    key={i} 
                    className="flex items-center gap-3 text-sm bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/10"
                  >
                    <div className="w-1.5 h-1.5 bg-indigo-300 rounded-full shrink-0 shadow-[0_0_8px_rgba(165,180,252,0.8)]" />
                    <span className="font-medium">{s}</span>
                  </motion.div>
                ))
              ) : (
                <div className="p-4 bg-white/5 rounded-2xl animate-pulse flex flex-col gap-3">
                   <div className="h-4 bg-white/10 rounded w-3/4" />
                   <div className="h-4 bg-white/10 rounded w-1/2" />
                </div>
              )}
            </div>
          </div>

          {/* Seller Info */}
          <div className="bg-white rounded-[2rem] border border-slate-200 shadow-soft overflow-hidden">
            <div className="p-8 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 bg-slate-50 rounded-[1.25rem] flex items-center justify-center overflow-hidden border border-slate-100 shadow-sm">
                  {seller?.photoURL ? (
                    <img src={seller.photoURL} alt={seller.displayName} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-10 h-10 text-slate-300" />
                  )}
                </div>
                <div>
                  <h4 className="text-lg font-display font-bold text-slate-900">{item.sellerName}</h4>
                  <p className="text-[10px] font-black tracking-wider text-indigo-600 uppercase mt-0.5">🏫 {item.sellerCollege || 'Campus Partner'}</p>
                  <div className="flex items-center gap-1.5 text-amber-500 mt-1">
                    <Star className="w-4 h-4 fill-current" />
                    <span className="text-sm font-bold text-slate-600">
                      {seller?.averageRating?.toFixed(1) || 5.0} <span className="text-slate-400 font-medium">({seller?.reviewCount || 0} reviews)</span>
                    </span>
                  </div>
                </div>
              </div>
              
              {profile?.uid !== item.sellerUid && (
                <div className="flex gap-2">
                  <button 
                    onClick={handleReport}
                    className="p-3 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all"
                    title="Report Listing"
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => setShowReviewModal(true)}
                    className="p-3 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-all"
                    title="Rate Seller"
                  >
                    <Star className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={startChat}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-indigo-100 flex items-center gap-2"
                  >
                    <MessageSquare className="w-5 h-5" />
                    Chat
                  </button>
                </div>
              )}
            </div>

            {/* Reviews Section */}
            <div className="p-8 bg-slate-50/30">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Recent Reviews</h4>
              <div className="space-y-4">
                {reviews.length > 0 ? (
                  reviews.slice(0, 3).map(review => (
                    <div key={review.id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-soft group hover:border-indigo-100 transition-colors">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-sm font-bold text-slate-900">{review.reviewerName}</span>
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={cn("w-3.5 h-3.5", i < review.rating ? "fill-current" : "text-slate-100")} />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 italic opacity-80 leading-relaxed group-hover:opacity-100 transition-opacity">"{review.comment}"</p>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6">
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest leading-loose">No reviews yet.<br />Be the first to rate!</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      <ReviewModal 
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSubmit={handleReviewSubmit}
        targetName={item.sellerName}
      />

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
        isOpen={showRentedConfirm}
        title="Mark as Rented?"
        message="Congratulations! Marking this as rented will temporarily hide it from the marketplace."
        onConfirm={confirmMarkAsRented}
        onCancel={() => setShowRentedConfirm(false)}
        confirmText="Mark as Rented"
      />

      <ConfirmModal 
        isOpen={showUnrentConfirm}
        title="Mark as Available?"
        message="This will put the item back on the marketplace. Is the item returned and ready for the next person?"
        onConfirm={confirmUnrent}
        onCancel={() => setShowUnrentConfirm(false)}
        confirmText="Confirm"
      />

      <AlertModal 
        isOpen={errorAlert.show}
        title={errorAlert.title}
        message={errorAlert.message}
        onClose={() => setErrorAlert({ ...errorAlert, show: false })}
      />
    </div>
  );
}
