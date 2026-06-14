import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell, Sparkles, Zap, ShieldCheck, Package } from 'lucide-react';

export default function NotificationPopup() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Show popup after a short delay on mount
    const timer = setTimeout(() => {
      const hasSeen = localStorage.getItem('hasSeenWelcomePopup');
      if (!hasSeen) {
        setIsOpen(true);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  const closePopup = () => {
    setIsOpen(false);
    localStorage.setItem('hasSeenWelcomePopup', 'true');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative max-w-lg w-full bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
          >
            <button 
              onClick={closePopup}
              className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors z-10"
            >
              <X className="w-5 h-5 text-slate-400" />
            </button>

            <div className="p-8 md:p-12">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-100">
                  <Bell className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-slate-900">What's New?</h2>
                  <p className="text-slate-500 text-sm">Latest updates for Campus Grab</p>
                </div>
              </div>

              <div className="space-y-6">
                <UpdateItem 
                  icon={<Sparkles className="text-amber-500" />}
                  title="Academic Section"
                  description="Now buy and sell assignments, lab manuals, and textbooks in the new Academic category."
                />
                <UpdateItem 
                  icon={<ShieldCheck className="text-emerald-500" />}
                  title="Blockchain Identity"
                  description="Your profile is now secured with a cryptographic hash linked to your roll number."
                />
                <UpdateItem 
                  icon={<Package className="text-indigo-500" />}
                  title="Bulk Listing"
                  description="Moving out? List all your hostel items at once with our new Bulk Listing feature."
                />
              </div>

              <button 
                onClick={closePopup}
                className="w-full mt-10 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold transition-all shadow-xl shadow-slate-200"
              >
                Got it, thanks!
              </button>
            </div>
            
            {/* Decorative background element */}
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-indigo-50 rounded-full blur-3xl opacity-50 pointer-events-none" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function UpdateItem({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="flex gap-4">
      <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 border border-slate-100">
        {icon}
      </div>
      <div>
        <h4 className="font-bold text-slate-900 text-sm">{title}</h4>
        <p className="text-slate-500 text-xs leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
