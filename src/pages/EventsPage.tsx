import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db } from '../firebase';
import { CampusEvent, UserProfile } from '../types';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Users, 
  Plus, 
  Search, 
  ExternalLink, 
  Ticket, 
  X,
  PlusCircle,
  Filter,
  Sparkles,
  ArrowRight,
  Info,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { formatDate } from '../lib/date-utils';
import AlertModal from '../components/AlertModal';

export default function EventsPage({ profile }: { profile: UserProfile | null }) {
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alert, setAlert] = useState<{show: boolean, title: string, message: string}>({ show: false, title: '', message: '' });

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    location: '',
    category: 'tech' as CampusEvent['category'],
    registrationLink: '',
    externalLink: '',
    price: '',
    isFree: true
  });

  useEffect(() => {
    const q = query(collection(db, 'events'), orderBy('date', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEvents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CampusEvent)));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setIsSubmitting(true);

    try {
      await addDoc(collection(db, 'events'), {
        organizerId: profile.uid,
        organizerName: profile.displayName,
        title: formData.title,
        description: formData.description,
        date: formData.date,
        time: formData.time,
        location: formData.location,
        category: formData.category,
        registrationLink: formData.registrationLink,
        externalLink: formData.externalLink,
        price: formData.isFree ? 0 : Number(formData.price),
        isFree: formData.isFree,
        attendees: [],
        createdAt: serverTimestamp()
      });
      setShowAddModal(false);
      setFormData({
        title: '',
        description: '',
        date: '',
        time: '',
        location: '',
        category: 'tech',
        registrationLink: '',
        externalLink: '',
        price: '',
        isFree: true
      });
      setAlert({
        show: true,
        title: "Event Created!",
        message: "Your campus event has been successfully listed."
      });
    } catch (error: any) {
      console.error("Error adding event:", error);
      setAlert({
        show: true,
        title: "Creation Failed",
        message: error.message || "Failed to create event. Please try again."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRsvp = async (event: CampusEvent) => {
    if (!profile) {
      setAlert({
        show: true,
        title: "Login Required",
        message: "Please log in to RSVP for events."
      });
      return;
    }

    const isAttending = event.attendees.includes(profile.uid);
    try {
      await updateDoc(doc(db, 'events', event.id), {
        attendees: isAttending ? arrayRemove(profile.uid) : arrayUnion(profile.uid)
      });
    } catch (error) {
      console.error("Error updating RSVP:", error);
    }
  };

  const filteredEvents = events.filter(event => {
    const matchesSearch = event.title.toLowerCase().includes(search.toLowerCase()) || 
                         event.description.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || event.category === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="flex-1 min-h-screen bg-slate-50/50 pb-24">
      {/* Background Decor */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-amber-500/5 rounded-full blur-[120px] -translate-y-1/2 -translate-x-1/4" />
      </div>

      <div className="max-w-7xl mx-auto pt-12 relative z-10 px-8">
        {/* Hero Section */}
        <section className="relative z-10 overflow-hidden rounded-[3rem] bg-slate-900 p-8 md:p-16 text-white shadow-2xl border border-white/5 mb-12">
          {/* Background Image Overlay */}
          <div className="absolute inset-0 z-0">
            <img 
              src="https://images.unsplash.com/photo-1540575861501-7c0b8b17a95b?auto=format&fit=crop&q=80" 
              alt="Events" 
              className="w-full h-full object-cover opacity-30 mix-blend-overlay"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900/80 to-transparent" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 mb-6"
              >
                <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10">
                  <Calendar className="w-6 h-6 text-amber-400" />
                </div>
                <span className="text-xs font-black text-slate-300 uppercase tracking-widest">Events & Fests</span>
              </motion.div>
              <h2 className="text-5xl md:text-7xl font-display font-black text-white mb-6 tracking-tight leading-none">Stay <br /><span className="text-amber-400 italic font-medium font-sans text-3xl md:text-5xl">Updated.</span></h2>
              <p className="text-slate-300 font-medium text-lg leading-relaxed max-w-sm mb-10">Discover workshops, seminars, cultural fests and networking meetups happening across your campus.</p>
              
              <button 
                onClick={() => setShowAddModal(true)}
                className="px-8 py-4 bg-white text-slate-900 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-amber-400 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95"
              >
                Host an Event <PlusCircle size={18} />
              </button>
            </div>

            <div className="hidden lg:flex items-center justify-center">
               <div className="grid grid-cols-2 gap-4">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="w-32 h-32 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] flex items-center justify-center group hover:bg-white/10 transition-colors">
                       <Sparkles className="w-12 h-12 text-white/20 group-hover:text-amber-400 group-hover:scale-110 transition-all" />
                    </div>
                  ))}
               </div>
            </div>
          </div>
        </section>

        {/* Discovery Bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12">
           <div className="relative flex-1 max-w-xl w-full">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input 
                 type="text"
                 placeholder="Search events by name, club or theme..."
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 className="w-full h-16 bg-white rounded-[2rem] border border-slate-100 pl-16 pr-8 text-sm font-medium focus:ring-4 focus:ring-indigo-100 outline-none transition-all shadow-xl shadow-slate-200/40"
              />
           </div>

           <div className="flex bg-white p-2 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/40">
             {['all', 'tech', 'cultural', 'academic', 'sports'].map((cat) => (
               <button
                 key={cat}
                 onClick={() => setFilter(cat)}
                 className={cn(
                   "px-6 py-3 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest transition-all",
                   filter === cat ? "bg-slate-900 text-white shadow-lg" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                 )}
               >
                 {cat}
               </button>
             ))}
           </div>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center gap-4 text-slate-400">
             <Loader2 className="w-12 h-12 animate-spin text-indigo-500" />
             <p className="font-black uppercase tracking-widest text-xs">Syncing Hub...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredEvents.map((event) => (
              <EventCard 
                key={event.id} 
                event={event} 
                onRsvp={() => handleRsvp(event)}
                isAttending={profile ? event.attendees.includes(profile.uid) : false}
              />
            ))}
            {filteredEvents.length === 0 && (
              <div className="col-span-full py-24 text-center bg-white rounded-[3rem] border border-dashed border-slate-200 flex flex-col items-center gap-6">
                 <Calendar className="w-16 h-16 text-slate-100" />
                 <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No events found matching your search</p>
                 <button onClick={() => {setSearch(''); setFilter('all');}} className="text-indigo-600 font-bold uppercase text-[10px] tracking-widest hover:underline">Clear Filters</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Event Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl p-10 overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-10">
                <div>
                   <h2 className="text-4xl font-black text-slate-900 tracking-tight">Host an Event</h2>
                   <p className="text-slate-500 font-medium text-lg italic">Gather the campus community.</p>
                </div>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-4 bg-slate-50 text-slate-400 rounded-2xl hover:bg-slate-100 transition-all hover:rotate-90"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddEvent} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Event Title</label>
                    <input 
                      required
                      value={formData.title}
                      onChange={e => setFormData({...formData, title: e.target.value})}
                      placeholder="e.g. Hackathon 2024"
                      className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all placeholder:text-slate-300 font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Category</label>
                    <select 
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value as any})}
                      className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-medium appearance-none"
                    >
                      <option value="tech">Tech</option>
                      <option value="cultural">Cultural</option>
                      <option value="sports">Sports</option>
                      <option value="academic">Academic</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Location Details</label>
                  <div className="relative">
                    <MapPin className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      required
                      value={formData.location}
                      onChange={e => setFormData({...formData, location: e.target.value})}
                      placeholder="e.g. Auditorium Hall 2 or Main Ground"
                      className="w-full h-14 pl-14 pr-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Event Date</label>
                    <input 
                      required
                      type="date"
                      value={formData.date}
                      onChange={e => setFormData({...formData, date: e.target.value})}
                      className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Start Time</label>
                    <input 
                      required
                      type="time"
                      value={formData.time}
                      onChange={e => setFormData({...formData, time: e.target.value})}
                      className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">About the Event</label>
                  <textarea 
                    required
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    rows={4}
                    placeholder="Provide details about what to expect, guest speakers, rules, etc."
                    className="w-full p-6 bg-slate-50 border border-slate-100 rounded-3xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all resize-none font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Registration Link (Forms, External)</label>
                      <input 
                        value={formData.registrationLink}
                        onChange={e => setFormData({...formData, registrationLink: e.target.value})}
                        placeholder="https://forms.gle/..."
                        className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
                      />
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Official Website/Link</label>
                      <input 
                        value={formData.externalLink}
                        onChange={e => setFormData({...formData, externalLink: e.target.value})}
                        placeholder="https://society.com"
                        className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
                      />
                   </div>
                </div>

                <div className="p-8 bg-slate-50 rounded-[2.5rem] border border-slate-100 space-y-6">
                   <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-sm font-black text-slate-900 uppercase tracking-tight">Ticket Pricing</span>
                        <span className="text-xs text-slate-400 font-medium">Is this a paid entry event?</span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, isFree: !formData.isFree})}
                        className={cn(
                          "w-12 h-6 rounded-full relative transition-colors duration-200",
                          formData.isFree ? "bg-slate-300" : "bg-amber-500"
                        )}
                      >
                         <div className={cn(
                           "absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform",
                           !formData.isFree ? "translate-x-6" : ""
                         )} />
                      </button>
                   </div>
                   
                   {!formData.isFree && (
                     <motion.div 
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative"
                     >
                        <Ticket className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input 
                           type="number"
                           required={!formData.isFree}
                           value={formData.price}
                           onChange={e => setFormData({...formData, price: e.target.value})}
                           placeholder="Price per pass (₹)"
                           className="w-full h-14 pl-14 pr-6 bg-white border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-black text-indigo-600"
                        />
                     </motion.div>
                   )}
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-4 p-5 bg-indigo-50 border border-indigo-100 rounded-3xl">
                     <Info className="w-5 h-5 text-indigo-500 mt-1" />
                     <p className="text-xs text-indigo-600 font-medium leading-relaxed">
                        By hosting an event, you agree to comply with campus regulations. Inappropriate or misleading events will be removed immediately.
                     </p>
                  </div>
                  <button 
                    disabled={isSubmitting}
                    className="w-full h-16 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 text-white rounded-[1.5rem] font-black uppercase tracking-[0.2em] transition-all shadow-2xl flex items-center justify-center gap-3 active:scale-[0.98]"
                  >
                    {isSubmitting ? <Loader2 size={24} className="animate-spin" /> : <><Sparkles size={20} /> Publish Event</>}
                  </button>
                </div>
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
  );
}

function EventCard({ event, onRsvp, isAttending }: { event: CampusEvent, onRsvp: () => void, isAttending: boolean, key?: any }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="group bg-white rounded-[3rem] border border-slate-100 overflow-hidden hover:shadow-2xl hover:shadow-amber-100 transition-all duration-500 flex flex-col h-full"
    >
      <div className="h-48 bg-slate-900 relative overflow-hidden">
        <img 
           src={event.image || `https://picsum.photos/seed/${event.id}/800/400`} 
           className="w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-1000" 
           alt={event.title} 
        />
        <div className="absolute top-4 left-4 bg-white/20 backdrop-blur-md rounded-2xl px-4 py-2 border border-white/10">
           <span className="text-[10px] font-black text-white uppercase tracking-widest">{event.category}</span>
        </div>
        {!event.isFree && (
          <div className="absolute top-4 right-4 bg-amber-400 text-slate-900 font-black text-xs px-4 py-2 rounded-2xl shadow-xl">
             ₹{event.price}
          </div>
        )}
      </div>

      <div className="p-8 flex-1 flex flex-col">
        <div className="flex items-center gap-3 text-slate-400 mb-4">
           <div className="p-2 bg-slate-50 rounded-xl">
              <Calendar size={14} className="text-amber-500" />
           </div>
           <span className="text-xs font-bold tracking-tight">{formatDate(event.date)} • {event.time}</span>
        </div>

        <h3 className="text-2xl font-black text-slate-900 mb-3 tracking-tight group-hover:text-amber-600 transition-colors leading-tight">{event.title}</h3>
        <p className="text-slate-500 text-sm font-medium leading-relaxed line-clamp-3 mb-8 flex-1">{event.description}</p>

        <div className="space-y-4 pt-6 border-t border-slate-50">
           <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                 <MapPin size={14} className="text-slate-400" />
                 <span className="text-xs font-bold text-slate-400 truncate max-w-[120px]">{event.location}</span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
                 <Users size={12} className="text-slate-400" />
                 <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">{event.attendees.length} attending</span>
              </div>
           </div>

           <div className="flex gap-2 pt-2">
              <button 
                onClick={onRsvp}
                className={cn(
                  "flex-1 h-12 rounded-[1rem] text-[10px] font-black uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-2",
                  isAttending 
                    ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                    : "bg-slate-900 text-white hover:bg-slate-800 active:scale-95"
                )}
              >
                {isAttending ? <><CheckCircle2 size={16} /> RSVP'd</> : "Quick RSVP"}
              </button>
              
              {event.registrationLink && (
                <a 
                   href={event.registrationLink} 
                   target="_blank" 
                   rel="noopener noreferrer"
                   className="w-12 h-12 bg-white border border-slate-100 rounded-[1rem] flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm"
                >
                   <ArrowRight size={20} />
                </a>
              )}
              {event.externalLink && (
                 <a 
                    href={event.externalLink} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="w-12 h-12 bg-white border border-slate-100 rounded-[1rem] flex items-center justify-center text-slate-400 hover:text-amber-500 hover:border-amber-100 transition-all shadow-sm"
                 >
                    <ExternalLink size={20} />
                 </a>
              )}
           </div>
        </div>
      </div>
    </motion.div>
  );
}
