import React from 'react';
import { ShieldAlert, MapPin, HandCoins, UserCheck, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';

export default function SafetyCard() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-amber-50 border border-amber-100 rounded-3xl p-6 space-y-4"
    >
      <div className="flex items-center gap-3 text-amber-700">
        <ShieldAlert className="w-5 h-5" />
        <h3 className="font-black text-sm uppercase tracking-widest">Safe Exchange Guide</h3>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Tip 
          icon={<MapPin className="w-4 h-4" />} 
          title="Safe Meetups" 
          desc="Meet in public campus areas like the Student Hub or Library."
        />
        <Tip 
          icon={<HandCoins className="w-4 h-4" />} 
          title="No Advance Cash" 
          desc="Never pay before inspecting the item or gig results."
        />
        <Tip 
          icon={<UserCheck className="w-4 h-4" />} 
          title="Verify ID" 
          desc="Ask for the student's ID if the deal feels suspicious."
        />
        <Tip 
          icon={<ShieldCheck className="w-4 h-4" />} 
          title="Report Scams" 
          desc="Use the report button if you see fake listings."
        />
      </div>
    </motion.div>
  );
}

function Tip({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="flex gap-3">
      <div className="shrink-0 w-8 h-8 rounded-xl bg-white flex items-center justify-center text-amber-600 shadow-sm">
        {icon}
      </div>
      <div>
        <p className="text-xs font-bold text-amber-900 mb-0.5">{title}</p>
        <p className="text-[10px] text-amber-700 leading-relaxed font-medium">{desc}</p>
      </div>
    </div>
  );
}
