import React from 'react';

const GlobalFloatingProgress = ({ processState }: { processState: { active: boolean, type: string, progress: number } }) => {
  if (!processState.active) return null;

  return (
    <div className="fixed bottom-24 md:bottom-10 right-5 md:right-10 z-[9999] animate-in slide-in-from-bottom-5 fade-in duration-300">
      <div className="bg-[#0d0f1a] border border-orange-500/30 rounded-2xl shadow-[0_0_30px_rgba(249,115,22,0.15)] p-4 w-72 backdrop-blur-xl">
         <div className="flex items-center gap-3 mb-3">
            <div className="relative">
               <div className="w-8 h-8 rounded-full border-2 border-orange-500/20 border-t-orange-500 animate-spin"></div>
               <div className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-white">{processState.progress}%</div>
            </div>
            <div>
               <h4 className="text-white font-black italic uppercase text-[10px] tracking-wider leading-none">AI SEDANG BEKERJA...</h4>
               <p className="text-[9px] text-gray-400 font-bold uppercase mt-0.5">{processState.type === 'SHOPPING' ? 'ANALISIS BELANJA' : 'ANALISIS RESEP'}</p>
            </div>
         </div>
         <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-orange-500 transition-all duration-300 ease-out" style={{ width: `${processState.progress}%` }}></div>
         </div>
      </div>
    </div>
  );
};

export default GlobalFloatingProgress;