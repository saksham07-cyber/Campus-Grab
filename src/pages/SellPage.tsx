import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';
import { Camera, Tag, IndianRupee, MapPin, Package, Info, CheckCircle2, Leaf, Trash2, Plus, Zap, ShoppingBag, Loader2, Sparkles, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import AlertModal from '../components/AlertModal';
import { compressImage } from '../lib/image-utils';
import { GoogleGenAI } from "@google/genai";

export default function SellPage({ profile }: { profile: UserProfile | null }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [listingCount, setListingCount] = useState<number | null>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });
  
  const [imageLoading, setImageLoading] = useState(false);
  const [suggestingPrice, setSuggestingPrice] = useState(false);
  const [suggestionReason, setSuggestionReason] = useState('');
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: 'Books',
    type: 'sale' as 'sale' | 'rent',
    rentalDuration: '',
    depositAmount: '',
    location: profile?.studentType === 'hosteller' ? 'Hostel' : 'Off-campus',
    images: [] as string[],
    condition: 'Excellent' as 'New' | 'Excellent' | 'Good' | 'Fair',
    isNegotiable: false,
  });

  useEffect(() => {
    if (!profile) return;
    const fetchListingCount = async () => {
      const q = query(collection(db, 'items'), where('sellerUid', '==', profile.uid));
      const snap = await getDocs(q);
      setListingCount(snap.size);
    };
    fetchListingCount();
  }, [profile]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) { // 10MB limit for raw file
        setErrorAlert({
           show: true,
           title: "File Too Large",
           message: "Please choose an image smaller than 10MB. We will compress it for you."
        });
        return;
      }

      setImageLoading(true);
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          // Compress the image before adding to state
          const compressed = await compressImage(reader.result as string);
          setFormData(prev => ({
            ...prev,
            images: [...prev.images, compressed].slice(0, 5)
          }));
        } catch (err) {
          console.error("Compression error:", err);
          setErrorAlert({
            show: true,
            title: "Process Failed",
            message: "Unsupported image format or failed to process."
          });
        } finally {
          setImageLoading(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const categories = ['Notes', 'Gadgets', 'Cycles', 'Furniture', 'Essentials', 'Fashion', 'Sports', 'Other'];

  const handleSmartSuggest = async () => {
    if (!formData.title || !formData.category) {
      setErrorAlert({
        show: true,
        title: "Missing Information",
        message: "Please provide at least a title and category for the AI to suggest a price."
      });
      return;
    }

    setSuggestingPrice(true);
    setSuggestionReason('');
    
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("API Key configuration error. Please ensure the Gemini API key is set in the environment.");
      }
      
      const ai = new GoogleGenAI({ apiKey });

      const prompt = `As a campus marketplace expert for "CampusGrab", suggest a fair second-hand price in Indian Rupees (₹) for:
      Title: ${formData.title}
      Category: ${formData.category}
      Description: ${formData.description || 'No description provided'}
      Condition: ${formData.condition}
      
      Return ONLY a JSON object with:
      {
        "suggestedPrice": number,
        "reason": "a very short reason (max 12 words)"
      }`;

      const response = await ai.models.generateContent({ 
        model: "gemini-3-flash-preview", 
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });
      
      let text = response.text || "{}";
      
      // Safety: Strip markdown if present
      if (text.includes("```")) {
        text = text.replace(/```json/g, "").replace(/```/g, "").trim();
      }

      const data = JSON.parse(text);

      if (data.suggestedPrice) {
        setFormData(prev => ({ ...prev, price: Math.round(data.suggestedPrice).toString() }));
        setSuggestionReason(data.reason || "AI Suggested Price");
      } else {
        throw new Error("AI returned an invalid response format.");
      }
    } catch (error: any) {
      console.error("AI Price Suggest Error:", error);
      setErrorAlert({
        show: true,
        title: "AI Helper Problem",
        message: error.message.includes("API Key") 
          ? "The AI service is not configured correctly. Please contact support." 
          : "Could not get a suggestion right now. Please enter a price manually."
      });
    } finally {
      setSuggestingPrice(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    // PREMIUM CHECK
    if (!profile.isPremium && listingCount !== null && listingCount >= 2) {
      setShowAlert(true);
      return;
    }
    
    setLoading(true);
    try {
      if (formData.title.length > 150) {
        throw new Error("Title must be less than 150 characters.");
      }
      if (Number.isNaN(Number(formData.price)) || Number(formData.price) < 0) {
        throw new Error("Please enter a valid price.");
      }

      const newItem = {
        sellerUid: profile.uid,
        sellerName: profile.displayName,
        sellerStudentType: profile.studentType || 'hosteller',
        sellerCollege: profile.college || 'Campus Student',
        title: formData.title,
        description: formData.description,
        price: Number(formData.price),
        category: formData.category,
        type: formData.type,
        condition: formData.condition,
        isNegotiable: formData.isNegotiable,
        rentalDuration: formData.type === 'rent' ? formData.rentalDuration : '',
        depositAmount: formData.type === 'rent' ? Number(formData.depositAmount) : 0,
        images: formData.images,
        status: 'available',
        location: formData.location,
        isBulk: false,
        createdAt: serverTimestamp(),
      };
      
      await addDoc(collection(db, 'items'), newItem);
      setSuccess(true);
      setTimeout(() => navigate('/'), 2000);
    } catch (error: any) {
      console.error("Error adding item:", error);
      setErrorAlert({
        show: true,
        title: "Listing Failed",
        message: error.message || "Something went wrong while listing your item. Please try again."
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
          className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-6"
        >
          <CheckCircle2 className="w-10 h-10 text-emerald-600" />
        </motion.div>
        <h2 className="text-3xl font-bold text-slate-900 mb-2">Item Listed!</h2>
        <p className="text-slate-500">Your item is now live on the marketplace.</p>
      </div>
    );
  }

  const isLimitReached = !profile?.isPremium && listingCount !== null && listingCount >= 2;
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
        <section className="relative z-10 overflow-hidden rounded-[2.5rem] bg-indigo-950 p-8 md:p-16 text-white shadow-2xl border border-white/5 mb-12">
          {/* Background Image with Overlay */}
          <div className="absolute inset-0 z-0">
            <img 
              src="https://images.unsplash.com/photo-1541339907198-e08759dfc3f0?auto=format&fit=crop&q=80" 
              alt="Sell" 
              className="w-full h-full object-cover opacity-30 mix-blend-luminosity"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-950 via-indigo-950/80 to-transparent" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 mb-6"
              >
                <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10">
                  <Plus className="w-6 h-6 text-amber-400" />
                </div>
                <span className="text-xs font-black text-indigo-300 uppercase tracking-widest">Marketplace</span>
              </motion.div>
              <h2 className="text-5xl md:text-6xl font-display font-black text-white mb-4 tracking-tight leading-none">List <br /><span className="text-amber-400 italic font-medium font-sans text-3xl md:text-5xl">Your Item.</span></h2>
              <p className="text-indigo-200/80 font-medium text-lg leading-relaxed max-w-sm">Sell or rent within your campus securely. Connect with student buyers instantly.</p>
            </div>

            {!profile?.isPremium && (
              <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10 shadow-2xl space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Free Tier Status</span>
                  <Zap size={14} className="text-amber-400 fill-amber-400" />
                </div>
                <div className="space-y-4">
                  <div className="flex items-end justify-between">
                     <span className="text-4xl font-black text-white">{listingCount || 0}<span className="text-lg text-white/40">/2</span></span>
                     <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Resets in {daysUntilReset()} days</span>
                  </div>
                  <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(((listingCount || 0) / 2) * 100, 100)}%` }}
                      className={cn(
                        "h-full transition-all",
                        (listingCount || 0) >= 2 ? "bg-red-500" : "bg-indigo-400"
                      )} 
                    />
                  </div>
                </div>
                <button 
                  onClick={() => navigate('/profile')}
                  className="w-full py-3 bg-white text-slate-950 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-amber-400 transition-all flex items-center justify-between px-4"
                >
                  Boost Visibility
                  <ArrowRight size={12} />
                </button>
              </div>
            )}
          </div>
        </section>

      <div className="max-w-2xl mx-auto relative z-10 pb-24">

      {isLimitReached ? (
        <div className="bg-white p-12 rounded-[2.5rem] border border-slate-200 text-center shadow-xl shadow-slate-200/50">
          <div className="w-20 h-20 bg-amber-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Zap className="w-10 h-10 text-amber-600" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-4">Listing Limit Reached</h3>
          <p className="text-slate-500 mb-8 max-w-sm mx-auto">
            You've used your 2 free listings for this month. Upgrade to **CampusGrab Premium** for unlimited listings and featured placement!
          </p>
          <button 
            onClick={() => navigate('/profile')}
            className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:scale-105 transition-all"
          >
            Upgrade to Premium
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
        {/* Image Upload */}
        <div className="space-y-4">
          <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
            <Camera className="w-4 h-4" /> Photos ({formData.images.length}/5)
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-4">
            {formData.images.map((img, i) => (
              <div key={i} className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200">
                <img src={img} className="w-full h-full object-cover" alt="Preview" />
                <button 
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, images: prev.images.filter((_, idx) => idx !== i) }))}
                  className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full shadow-lg"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {formData.images.length < 5 && (
              <label className="aspect-square bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1 hover:border-indigo-400 hover:bg-indigo-50 transition-all cursor-pointer group">
                {imageLoading ? (
                  <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                ) : (
                  <>
                    <Plus className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" />
                    <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase">Add</span>
                  </>
                )}
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={handleImageUpload} 
                  disabled={imageLoading}
                />
              </label>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <Tag className="w-4 h-4" /> Item Title
            </label>
            <input 
              required
              type="text"
              placeholder="e.g. Engineering Physics Textbook"
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
              className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <IndianRupee className="w-4 h-4" /> Price
              </span>
              <button 
                type="button"
                onClick={handleSmartSuggest}
                disabled={suggestingPrice || !formData.title}
                className="text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5 bg-indigo-50 px-2 py-1 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {suggestingPrice ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                AI Suggest
              </button>
            </label>
            <div className="relative">
              <input 
                required
                type="number"
                placeholder="0.00"
                value={formData.price}
                onChange={e => {
                  setFormData({...formData, price: e.target.value});
                  setSuggestionReason('');
                }}
                className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-bold"
              />
              <AnimatePresence>
                {suggestionReason && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute -bottom-6 left-1 text-[10px] font-bold text-indigo-500 italic flex items-center gap-1"
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {suggestionReason}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Category</label>
            <select 
              value={formData.category}
              onChange={e => setFormData({...formData, category: e.target.value})}
              className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all appearance-none"
            >
              {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Listing Type</label>
            <div className="flex bg-slate-100 p-1 rounded-2xl">
              <button 
                type="button"
                onClick={() => setFormData({...formData, type: 'sale'})}
                className={cn(
                  "flex-1 py-2 rounded-xl text-sm font-bold transition-all",
                  formData.type === 'sale' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
                )}
              >
                Sell
              </button>
              <button 
                type="button"
                onClick={() => setFormData({...formData, type: 'rent'})}
                className={cn(
                  "flex-1 py-2 rounded-xl text-sm font-bold transition-all",
                  formData.type === 'rent' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
                )}
              >
                Rent
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Item Condition</label>
            <div className="grid grid-cols-2 gap-2">
              {['New', 'Excellent', 'Good', 'Fair'].map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setFormData({ ...formData, condition: cond as any })}
                  className={cn(
                    "py-2 rounded-xl text-xs font-bold transition-all border",
                    formData.condition === cond 
                      ? "bg-indigo-50 border-indigo-200 text-indigo-600 shadow-sm" 
                      : "bg-white border-slate-200 text-slate-500 hover:border-indigo-200"
                  )}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 flex flex-col justify-center">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="flex flex-col">
                <span className="text-sm font-bold text-slate-900">Negotiable Price</span>
                <span className="text-[10px] text-slate-500 font-medium">Are you open to offers?</span>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, isNegotiable: !formData.isNegotiable })}
                className={cn(
                  "w-12 h-6 rounded-full relative transition-colors duration-200 ease-in-out",
                  formData.isNegotiable ? "bg-indigo-600" : "bg-slate-300"
                )}
              >
                <div className={cn(
                  "absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 ease-in-out",
                  formData.isNegotiable ? "translate-x-6" : ""
                )} />
              </button>
            </div>
          </div>
        </div>

        {formData.type === 'rent' && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-amber-50/50 p-6 rounded-3xl border border-amber-100"
          >
            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-slate-700">Rental Duration</label>
              <input 
                type="text"
                placeholder="e.g. 1 Semester, 1 Week"
                value={formData.rentalDuration}
                onChange={e => setFormData({...formData, rentalDuration: e.target.value})}
                className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>
            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-slate-700">Security Deposit (₹)</label>
              <input 
                type="number"
                placeholder="0"
                value={formData.depositAmount}
                onChange={e => setFormData({...formData, depositAmount: e.target.value})}
                className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>
          </motion.div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
            <Info className="w-4 h-4" /> Description
          </label>
          <textarea 
            required
            rows={4}
            placeholder="Describe the condition, age, and any other details..."
            value={formData.description}
            onChange={e => setFormData({...formData, description: e.target.value})}
            className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
          />
        </div>

        <div className="bg-indigo-50 p-6 rounded-3xl flex items-start gap-4">
          <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <Leaf className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <p className="font-bold text-indigo-900">Eco-Impact Bonus</p>
            <p className="text-sm text-indigo-700">Selling this item instead of it going to waste saves approx. 2.5kg of CO2. Your Eco-Impact score will increase!</p>
          </div>
        </div>

        <button 
          disabled={loading}
          className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-2xl font-bold text-lg shadow-xl shadow-indigo-100 transition-all"
        >
          {loading ? "Listing..." : "Post Listing"}
        </button>
      </form>
      )}

      <AlertModal 
        isOpen={showAlert}
        title="Listing Limit Reached"
        message="Free tier users can only list 2 items. Please upgrade to Premium for unlimited listings or remove an existing item."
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
    </div>
  );
}
