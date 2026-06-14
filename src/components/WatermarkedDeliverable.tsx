import React from 'react';
import { Shield, Lock, Eye, Download, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

interface WatermarkedDeliverableProps {
  url: string;
  isPaid: boolean;
  onPay: () => void;
  title: string;
  budget: number;
}

export default function WatermarkedDeliverable({ 
  url, 
  isPaid, 
  onPay, 
  title,
  budget 
}: WatermarkedDeliverableProps) {
  // Simple check if it's an image
  const isImage = /\.(jpg|jpeg|png|webp|avif|gif|svg)$/i.test(url) || url.startsWith('data:image');

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-2xl">
      <div className="p-6 border-b border-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-black text-slate-900 tracking-tight">{title}</h4>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Protected Deliverable</p>
          </div>
        </div>
        {!isPaid && (
          <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-50 text-amber-600 rounded-full border border-amber-100">
            <Lock className="w-3.5 h-3.5" />
            <span className="text-[10px] font-black uppercase tracking-widest">Locked</span>
          </div>
        )}
      </div>

      <div className="relative aspect-video bg-slate-100">
        {isImage ? (
          <div className="relative h-full w-full">
            <img 
              src={url} 
              alt="Deliverable Preview" 
              className={cn(
                "w-full h-full object-cover transition-all duration-700",
                !isPaid ? "blur-md brightness-75 scale-105" : "blur-0 brightness-100 scale-100"
              )}
            />
            {!isPaid && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none overflow-hidden">
                {/* Dynamic Watermark Pattern */}
                <div className="absolute inset-0 flex flex-wrap gap-12 rotate-[-25deg] justify-center items-center opacity-30">
                  {Array.from({ length: 48 }).map((_, i) => (
                    <span key={i} className="text-white text-lg font-black uppercase tracking-[0.4em] whitespace-nowrap">
                      CAMPUSGRAB PROTECTED
                    </span>
                  ))}
                </div>
                
                {/* Central Shield */}
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="relative z-10 bg-white/10 backdrop-blur-3xl border border-white/20 p-8 rounded-full shadow-2xl"
                >
                  <Lock className="w-16 h-16 text-white drop-shadow-2xl" />
                </motion.div>
                <p className="relative z-10 mt-6 text-white font-black text-lg uppercase tracking-widest drop-shadow-md">
                  Pay ₹{budget} to Unlock
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-12 text-center">
            <div className="w-20 h-20 bg-slate-200 rounded-3xl flex items-center justify-center mb-6">
              <Download className="w-10 h-10 text-slate-400" />
            </div>
            <h5 className="text-xl font-black text-slate-900 mb-2">Non-Previewable File</h5>
            <p className="text-slate-500 text-sm font-medium max-w-xs">
              This file is protected and cannot be previewed directly. Purchase the gig to download the original file.
            </p>
          </div>
        )}
      </div>

      <div className="p-6 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
        {isPaid ? (
          <>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-black text-slate-900">Payment Released</p>
                <p className="text-xs font-bold text-slate-400">You can now access the high-quality files.</p>
              </div>
            </div>
            <a 
              href={url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-8 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/20"
            >
              <Download className="w-4 h-4" />
              Download Originals
            </a>
          </>
        ) : (
          <>
            <div className="flex flex-col">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Escrow Balance</p>
              <p className="text-2xl font-black text-indigo-600">₹{budget}</p>
            </div>
            <button 
              onClick={onPay}
              className="w-full sm:w-auto px-10 py-5 bg-[#5831f7] text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-[#4828cc] transition-all flex items-center justify-center gap-2 shadow-2xl active:scale-95"
            >
              <Lock className="w-4 h-4" />
              Pay Into Escrow & Unlock
            </button>
          </>
        )}
      </div>
    </div>
  );
}
