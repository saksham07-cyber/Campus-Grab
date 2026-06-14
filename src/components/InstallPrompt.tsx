import React, { useState, useEffect } from 'react';
import { Sparkles, X, Smartphone, ArrowRight, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if app is already running in standalone (installed) mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                          (window.navigator as any).standalone === true;
    
    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // Listen for beforeinstallprompt event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      // Save the event so it can be triggered later
      setDeferredPrompt(e);
      
      // Only show after a short delay so the user is engaged, and if not dismissed before
      const hasDismissed = localStorage.getItem('pwa_prompt_dismissed');
      if (!hasDismissed) {
        setTimeout(() => {
          setShowPrompt(true);
        }, 3000);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Track successful installations
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowPrompt(false);
      setIsInstalled(true);
      console.log('CampusGrab PWA was successfully installed.');
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      // Fallback for browsers/iOS that don't support beforeinstallprompt
      alert("To install CampusGrab on your mobile phone:\n\n1. Open this website in Chrome or Safari on your phone.\n2. Tap the Share button (iOS) or Menu icon (Android/Chrome).\n3. Select 'Add to Home Screen' or 'Install App'.");
      return;
    }

    // Show the browser's install prompt
    deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);

    // Clear the deferred prompt variable; it can only be used once
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    // Persist dismissal so we don't display it on every single page load
    localStorage.setItem('pwa_prompt_dismissed', 'true');
  };

  if (isInstalled || !showPrompt) return null;

  return (
    <AnimatePresence>
      <div className="fixed bottom-24 md:bottom-8 left-4 right-4 md:left-auto md:right-8 z-[9000] max-w-md w-auto">
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="bg-slate-900 text-white rounded-[2rem] border border-white/10 shadow-2xl p-6 relative overflow-hidden"
        >
          {/* Neon gradients */}
          <div className="absolute -top-12 -right-12 w-28 h-28 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

          <button 
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-all"
          >
            <X size={16} />
          </button>

          <div className="flex gap-4 items-start relative z-10 pr-6">
            <div className="p-3.5 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex-shrink-0 shadow-lg text-white">
              <Smartphone size={24} className="animate-bounce" />
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black tracking-widest text-amber-400 uppercase bg-amber-400/10 px-2 py-0.5 rounded-md">Mobile App</span>
                <span className="text-xs text-slate-300 font-bold flex items-center gap-1"><Sparkles size={10} className="text-indigo-400" /> Standalone Mode</span>
              </div>
              <h4 className="text-lg font-black text-white tracking-tight leading-snug">Get the CampusGrab App</h4>
              <p className="text-slate-400 text-xs font-medium leading-relaxed">
                Add CampusGrab to your homeschool/app drawer for a responsive search, immediate notifications, and native full-screen execution.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 mt-6 pt-4 border-t border-white/5 relative z-10">
            <button
              onClick={handleDismiss}
              className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white transition-colors"
            >
              Maybe Later
            </button>
            <button
              onClick={handleInstallClick}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black uppercase tracking-widest text-[10px] rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/30"
            >
              Install App <Download size={14} />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
