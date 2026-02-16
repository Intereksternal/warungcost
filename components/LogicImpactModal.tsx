import React from 'react';
import { AlertTriangle, ArrowRight, RefreshCw, Unlink, Calculator } from 'lucide-react';
import { Ingredient } from '../types';

interface ImpactItem {
  variant: Ingredient;
  oldPrice: number;
  newPrice: number;
  ratio: number;
}

interface Props {
  isOpen: boolean;
  sourceItem: Ingredient;
  impacts: ImpactItem[];
  onSync: () => void;
  onNewLogic: () => void;
  onCancel: () => void;
}

const LogicImpactModal: React.FC<Props> = ({ isOpen, sourceItem, impacts, onSync, onNewLogic, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm animate-in fade-in" onClick={onCancel}></div>
      <div className="relative bg-[#161826] border border-orange-500/30 w-full max-w-lg rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0 text-orange-500 animate-pulse">
            <AlertTriangle size={24} />
          </div>
          <div>
             <h3 className="text-xl font-black text-white italic uppercase">DETEKSI LOGIKA HARGA</h3>
             <p className="text-sm text-gray-400 mt-1 leading-relaxed">
               Perubahan harga <b>{sourceItem.name}</b> mempengaruhi <b>{impacts.length} bahan lain</b> yang terhubung melalui rumus.
             </p>
          </div>
        </div>

        <div className="bg-black/40 rounded-xl p-4 border border-white/5 mb-6 max-h-[200px] overflow-y-auto custom-scrollbar">
            {impacts.map((imp) => (
                <div key={imp.variant.id} className="flex items-center justify-between mb-2 last:mb-0 text-sm">
                    <div className="flex-1">
                        <span className="text-gray-300 font-bold">{imp.variant.name}</span>
                        <span className="text-gray-500 text-xs ml-2">({imp.variant.unit})</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-gray-500 line-through text-xs">Rp {Math.round(imp.oldPrice).toLocaleString()}</span>
                        <ArrowRight size={12} className="text-gray-600"/>
                        <span className="text-orange-500 font-black italic">Rp {Math.round(imp.newPrice).toLocaleString()}</span>
                    </div>
                </div>
            ))}
        </div>
        
        <div className="grid grid-cols-1 gap-3">
           <button 
             onClick={onSync} 
             className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-4 rounded-xl font-black uppercase italic text-xs shadow-lg flex items-center justify-center gap-3 transition-all group"
           >
             <RefreshCw size={16} className="group-hover:rotate-180 transition-transform duration-500"/>
             <div className="text-left">
                <div className="leading-none mb-0.5">UPDATE HARGA TERKAIT</div>
                <div className="text-[9px] font-normal opacity-80 normal-case">Ikuti rumus lama, ubah semua harga varian</div>
             </div>
           </button>

           <div className="flex gap-3">
                <button 
                    onClick={onNewLogic} 
                    className="flex-1 bg-blue-600/10 hover:bg-blue-600 hover:text-white border border-blue-500/30 hover:border-blue-500 text-blue-400 px-4 py-3 rounded-xl font-black uppercase italic text-[10px] flex items-center justify-center gap-2 transition-all"
                >
                    <Calculator size={14}/>
                    <div className="text-left">
                        <div>BUAT LOGIKA BARU</div>
                        <div className="text-[8px] font-normal opacity-70 normal-case">Simpan rumus baru & jaga harga lain</div>
                    </div>
                </button>
                <button 
                    onClick={onCancel} 
                    className="bg-transparent hover:bg-white/5 text-gray-500 px-4 py-3 rounded-xl font-black uppercase italic text-[10px] transition-all"
                >
                    BATAL
                </button>
           </div>
        </div>

      </div>
    </div>
  );
};

export default LogicImpactModal;