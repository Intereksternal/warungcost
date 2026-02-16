
import React from 'react';
import { ClipboardList, Database, Utensils, BookPlus, ArrowRightLeft, HardDriveDownload, HardDriveUpload, Calculator, TrendingUp, PieChart, Trash2, RefreshCcw, Cloud } from 'lucide-react';
import { AppTab } from '../types';

interface NavigationProps {
    activeTab: AppTab;
    setActiveTab: (t: AppTab) => void;
    onBackup: () => void;
    onRestore: () => void;
    onReset: () => void;
}

const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab, onBackup, onRestore, onReset }) => (
  <nav className="fixed bottom-0 left-0 right-0 bg-[#07080d]/95 backdrop-blur-xl border-t border-white/5 flex justify-around p-2 pb-6 md:pb-3 md:relative md:border-t-0 md:bg-transparent md:flex-col md:w-60 md:h-screen md:p-5 md:gap-2 md:sticky md:top-0 z-50">
    <div className="hidden md:flex flex-col gap-0.5 mb-12 px-3">
      <h1 className="text-xl font-black text-orange-500 italic tracking-tighter uppercase leading-none">WarungCost</h1>
      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-[0.4em]">PRO VERSION</p>
    </div>
    <div className="flex md:flex-col flex-1 justify-around md:justify-start gap-1 md:gap-4 w-full overflow-x-auto md:overflow-visible">
      {[
        { id: 'input', icon: ClipboardList, label: 'Input Hub' },
        { id: 'recipe-hub', icon: BookPlus, label: 'Resep Hub' },
        { id: 'recipes', icon: Utensils, label: 'Data Resep' },
        { id: 'ingredients', icon: Database, label: 'Data Bahan' },
        { id: 'logic', icon: Calculator, label: 'Logika Harga' },
        { id: 'compare', icon: ArrowRightLeft, label: 'Pembanding' },
        { id: 'simulation', icon: PieChart, label: 'Kalkulator' },
        { id: 'history', icon: TrendingUp, label: 'Histori' },
        { id: 'cloud', icon: Cloud, label: 'Cloud Sync' },
      ].map((tab) => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id as AppTab)}
          className={`flex flex-col md:flex-row items-center gap-1 md:gap-4 px-4 py-3 rounded-lg transition-all relative group min-w-[70px] md:w-full ${
            activeTab === tab.id 
              ? 'text-orange-500 bg-orange-500/10 font-black' 
              : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
          }`}
        >
          <tab.icon size={activeTab === tab.id ? 20 : 18} className="transition-transform group-active:scale-90" />
          <span className="text-[9px] md:text-[11px] font-black uppercase italic tracking-wider leading-none text-center md:text-left whitespace-nowrap">{tab.label}</span>
          {activeTab === tab.id && <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-orange-500 rounded-full hidden md:block"></div>}
        </button>
      ))}
    </div>

    <div className="hidden md:flex flex-col gap-2 mt-auto pt-6 border-t border-white/5 px-2">
       <button onClick={onBackup} className="flex items-center gap-3 px-3 py-2 text-gray-500 hover:text-green-500 hover:bg-green-500/10 rounded-lg transition-all">
          <HardDriveDownload size={16} />
          <span className="text-[10px] font-black uppercase italic tracking-wider">BACKUP DATA</span>
       </button>
       <button onClick={onRestore} className="flex items-center gap-3 px-3 py-2 text-gray-500 hover:text-blue-500 hover:bg-blue-500/10 rounded-lg transition-all">
          <HardDriveUpload size={16} />
          <span className="text-[10px] font-black uppercase italic tracking-wider">RESTORE DATA</span>
       </button>
       <button onClick={onReset} className="flex items-center gap-3 px-3 py-2 text-gray-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all mt-2 border-t border-white/5 pt-3">
          <RefreshCcw size={16} />
          <span className="text-[10px] font-black uppercase italic tracking-wider">RESET / BERSIHKAN</span>
       </button>
    </div>
  </nav>
);

export default Navigation;
