import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Item, UserProfile } from '../types';
import { ChevronLeft, Save, Loader2, Camera, Trash2, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import AlertModal from '../components/AlertModal';
import { compressImage } from '../lib/image-utils';

export default function EditItemPage({ profile }: { profile: UserProfile | null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const [showAlert, setShowAlert] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState<'sale' | 'rent'>('sale');
  const [location, setLocation] = useState('');
  const [rentalDuration, setRentalDuration] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageLoading, setImageLoading] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });

  const categories = ['Books', 'Electronics', 'Furniture', 'Clothing', 'Sports', 'Academic', 'Other'];
  const locations = ['Hostel', 'Off-campus', 'Library', 'Canteen', 'Academic Block'];

  useEffect(() => {
    if (!id || !profile) return;

    const fetchItem = async () => {
      const docRef = doc(db, 'items', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as Item;
        if (data.sellerUid !== profile.uid) {
          navigate('/');
          return;
        }
        setItem(data);
        setTitle(data.title);
        setDescription(data.description);
        setPrice(data.price.toString());
        setCategory(data.category);
        setType(data.type);
        setLocation(data.location);
        setRentalDuration(data.rentalDuration || '');
        setDepositAmount(data.depositAmount?.toString() || '');
        setAvailableFrom(data.availableFrom || '');
        setImages(data.images || []);
      }
      setLoading(false);
    };

    fetchItem();
  }, [id, profile, navigate]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setErrorAlert({
           show: true,
           title: "File Too Large",
           message: "Please choose an image smaller than 10MB."
        });
        return;
      }

      setImageLoading(true);
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const compressed = await compressImage(reader.result as string);
          setImages(prev => [...prev, compressed].slice(0, 5));
        } catch (err) {
          console.error("Compression error:", err);
          setErrorAlert({
            show: true,
            title: "Process Failed",
            message: "Failed to process image."
          });
        } finally {
          setImageLoading(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !profile) return;

    setSaving(true);
    try {
      if (title.length > 150) {
        throw new Error("Title must be less than 150 characters.");
      }
      if (Number.isNaN(Number(price)) || Number(price) < 0) {
        throw new Error("Please enter a valid price.");
      }

      await updateDoc(doc(db, 'items', id), {
        title,
        description,
        price: Number(price),
        category,
        type,
        location,
        rentalDuration: type === 'rent' ? rentalDuration : '',
        depositAmount: type === 'rent' ? Number(depositAmount) : 0,
        availableFrom: type === 'rent' ? availableFrom : '',
        images,
        updatedAt: serverTimestamp()
      });
      navigate(`/item/${id}`);
    } catch (error) {
      console.error("Error updating item:", error);
      setShowAlert(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-20 text-center">Loading...</div>;
  if (!item) return <div className="py-20 text-center">Item not found.</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors"
      >
        <ChevronLeft className="w-5 h-5" />
        Back
      </button>

      <div className="bg-white p-8 md:p-12 rounded-[2.5rem] border border-slate-200 shadow-premium">
        <h2 className="text-4xl font-display font-black text-slate-900 mb-8">Edit Listing</h2>
        
        <form onSubmit={handleUpdate} className="space-y-6">
          {/* Photos */}
          <div className="space-y-4">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <Camera className="w-4 h-4" /> Photos ({images.length}/5)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-4">
              {images.map((img, i) => (
                <div key={i} className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200">
                  <img src={img} className="w-full h-full object-cover" alt="Preview" />
                  <button 
                    type="button"
                    onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))}
                    className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full shadow-lg"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {images.length < 5 && (
                <label className="aspect-square bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1 hover:border-indigo-400 hover:bg-indigo-50 transition-all cursor-pointer group">
                  {imageLoading ? (
                    <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                  ) : (
                    <>
                      <Plus className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" />
                      <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase">Add</span>
                    </>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={imageLoading} />
                </label>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Title</label>
            <input 
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              placeholder="e.g. Engineering Physics Textbook"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Price (₹)</label>
              <input 
                required
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                placeholder="0"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Category</label>
              <select 
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all appearance-none"
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Type</label>
            <div className="flex gap-4">
              <button 
                type="button"
                onClick={() => setType('sale')}
                className={`flex-1 py-4 rounded-2xl font-bold border transition-all ${type === 'sale' ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100' : 'bg-white border-slate-200 text-slate-500'}`}
              >
                For Sale
              </button>
              <button 
                type="button"
                onClick={() => setType('rent')}
                className={`flex-1 py-4 rounded-2xl font-bold border transition-all ${type === 'rent' ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100' : 'bg-white border-slate-200 text-slate-500'}`}
              >
                For Rent
              </button>
            </div>
          </div>

          {type === 'rent' && (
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
                  value={rentalDuration}
                  onChange={e => setRentalDuration(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-2 text-left">
                <label className="text-sm font-bold text-slate-700">Security Deposit (₹)</label>
                <input 
                  type="number"
                  placeholder="0"
                  value={depositAmount}
                  onChange={e => setDepositAmount(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-2 text-left col-span-full">
                <label className="text-sm font-bold text-slate-700">Next Available From</label>
                <input 
                  type="date"
                  value={availableFrom}
                  onChange={e => setAvailableFrom(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                  Only relevant if item is currently rented
                </p>
              </div>
            </motion.div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Pickup Location</label>
            <select 
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all appearance-none"
            >
              {locations.map(loc => <option key={loc} value={loc}>{loc}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Description</label>
            <textarea 
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
              placeholder="Describe the condition, usage, etc."
            />
          </div>

          <button 
            disabled={saving}
            className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-6 h-6 animate-spin" /> : <Save className="w-6 h-6" />}
            {saving ? 'Saving Changes...' : 'Update Listing'}
          </button>
        </form>
      </div>

      <AlertModal 
        isOpen={showAlert || errorAlert.show}
        title={errorAlert.show ? errorAlert.title : "Update Failed"}
        message={errorAlert.show ? errorAlert.message : "Something went wrong while updating your item. Please check your connection and try again."}
        onClose={() => {
          setShowAlert(false);
          setErrorAlert(prev => ({ ...prev, show: false }));
        }}
      />
    </div>
  );
}
