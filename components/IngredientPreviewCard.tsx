import React, { useState, useMemo } from 'react';
import { Link as LinkIcon, Database, Trash2, TrendingUp, Split, Sparkles, Search, X } from 'lucide-react';
import { Ingredient, ReceiptItemData } from '../types';

interface Props {
    item: ReceiptItemData;
    index: number;
    ingredients: Ingredient[];
    onUpdate: (updates: Partial<ReceiptItemData>) => void;
    onRemove: () => void;
    onLinkToDb: (dbItem: Ingredient) => void;
}

// Helper: Levenshtein Distance for fuzzy matching
const getLevenshteinDistance = (a: string, b: string) => {
   if (a.length === 0) return b.length;
   if (b.length === 0) return a.length;
   const matrix = [];
   for (let i = 0; i <= b.length; i++) matrix[i] = [i];
   for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
   for (let i = 1; i <= b.length; i++) {
     for (let j = 1; j <= a.length; j++) {
       if (b.charAt(i - 1) === a.charAt(j - 1)) {
         matrix[i][j] = matrix[i - 1][j - 1];
       } else {
         matrix[i][j] = Math.min(
           matrix[i - 1][j - 1] + 1,
           matrix[i][j - 1] + 1,
           matrix[i - 1][j] + 1
         );
       }
     }
   }
   return matrix[b.length][a.length];
 };

const IngredientPreviewCard: React.FC<Props> = ({ item, index, ingredients, onUpdate, onRemove, onLinkToDb }) => {
  const [isManualLinkOpen, setIsManualLinkOpen] = useState(false);
  
  // 1. Exact Match Logic
  const exactDbMatch = useMemo(() => {
    if (item.ingredientId && item.ingredientId !== 'new') {
      const found = ingredients.find((i) => i.id === item.ingredientId);
      if (found) return found;
    }
    const lowerName = (item.name || '').toLowerCase().trim();
    const lowerUnit = (item.unit || '').toLowerCase().trim();
    return ingredients.find((i) => 
      i.name.toLowerCase().trim() === lowerName && 
      i.unit.toLowerCase().trim() === lowerUnit
    );
  }, [item.ingredientId, item.name, item.unit, ingredients]);

  // 2. Variant Match (Same name, diff unit)
  const nameMatchDiffUnit = useMemo(() => {
     if (exactDbMatch) return [];
     const lowerName = (item.name || '').toLowerCase().trim();
     return ingredients.filter((i) => i.name.toLowerCase().trim() === lowerName);
  }, [item.name, exactDbMatch, ingredients]);

  // 3. Smart Fuzzy Match (Levenshtein + Substring)
  const similarItems = useMemo(() => {
     if (exactDbMatch || nameMatchDiffUnit.length > 0) return [];
     const lowerName = (item.name || '').toLowerCase().trim();
     if(lowerName.length < 2) return [];

     return ingredients.filter((i) => {
        const iName = i.name.toLowerCase();
        
        // A. Substring match
        if (iName.includes(lowerName) || lowerName.includes(iName)) return true;
        
        // B. Fuzzy Match (Levenshtein)
        const dist = getLevenshteinDistance(lowerName, iName);
        const maxLen = Math.max(lowerName.length, iName.length);
        // Allow ~40% difference or max 3 chars for flexibility
        return dist <= Math.min(3, Math.ceil(maxLen * 0.4)); 
     }).slice(0, 4); // Show top 4
  }, [item.name, exactDbMatch, nameMatchDiffUnit, ingredients]);

  const currentUnitPrice = (item.price || 0) / (item.amount || 1);

  const hasPriceWarning = exactDbMatch && Math.abs(exactDbMatch.pricePerUnit - currentUnitPrice) > 50;
  const hasVariantWarning = !exactDbMatch && nameMatchDiffUnit.length > 0;
  const hasSimilarWarning = !exactDbMatch && similarItems.length > 0;
  const hasRecommendations = hasPriceWarning || hasVariantWarning || hasSimilarWarning;

  const handleUseDbPrice = () => {
    if (!exactDbMatch) return;
    const newTotal = Math.round(exactDbMatch.pricePerUnit * item.amount);
    onUpdate({ price: newTotal });
  };

  return (
    <div className={`bg-[#0d0f1a] border ${exactDbMatch ? 'border-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.05)]' : 'border-white/5'} rounded-xl p-2 mb-2 relative transition-all group`}>
      <div className="flex items-center gap-2">
         <div className={`text-[9px] font-black w-4 text-center ${exactDbMatch ? 'text-green-500' : 'text-gray-600'}`}>#{index + 1}</div>
         
         <div className="flex-1 min-w-[80px]">
            <input 
              className="w-full bg-[#161826] border border-white/5 rounded px-2 py-1 text-white font-bold text-[11px] uppercase outline-none focus:border-orange-500/50 h-8" 
              value={item.name} 
              onChange={e => onUpdate({name: e.target.value})}
              placeholder="NAMA ITEM"
            />
         </div>

         <div className="w-14">
            <input 
              type="number"
              className="w-full bg-[#161826] border border-white/5 rounded px-1 py-1 text-white font-bold text-[11px] outline-none focus:border-orange-500/50 text-center h-8" 
              value={item.amount || ''} 
              onChange={e => onUpdate({amount: Number(e.target.value)})}
              placeholder="JML"
            />
         </div>

         <div className="w-16">
            <input 
              className="w-full bg-[#161826] border border-white/5 rounded px-1 py-1 text-white font-bold text-[11px] uppercase outline-none focus:border-orange-500/50 text-center h-8" 
              value={item.unit} 
              onChange={e => onUpdate({unit: e.target.value})}
              placeholder="SAT"
            />
         </div>

         <div className="w-20">
            <input 
              type="number"
              className="w-full bg-[#161826] border border-white/5 rounded px-2 py-1 text-orange-500 font-bold text-[11px] outline-none focus:border-orange-500/50 text-right h-8" 
              value={item.price || ''} 
              onChange={e => onUpdate({price: Number(e.target.value)})}
              placeholder="RP"
            />
         </div>

         <button 
           onClick={() => setIsManualLinkOpen(!isManualLinkOpen)}
           className={`w-8 h-8 flex items-center justify-center rounded border transition-all ${
             exactDbMatch 
               ? 'bg-green-500/10 border-green-500/30 text-green-500 hover:bg-green-500/20' 
               : hasRecommendations 
                 ? 'bg-orange-500/10 border-orange-500/30 text-orange-500 animate-pulse hover:bg-orange-500/20'
                 : 'bg-gray-800 border-white/5 text-gray-600 hover:text-white hover:bg-white/10'
           }`}
           title={exactDbMatch ? "Terhubung (Klik untuk koreksi)" : "Belum Terhubung (Klik untuk hubungkan manual)"}
         >
            {exactDbMatch ? <LinkIcon size={12}/> : <Database size={12}/>}
         </button>

         <button onClick={onRemove} className="w-8 h-8 flex items-center justify-center hover:bg-red-500/10 text-gray-600 hover:text-red-500 rounded transition-colors">
           <Trash2 size={12} />
         </button>
      </div>

      {(isManualLinkOpen || hasRecommendations) && (
         <div className="mt-2 pt-2 border-t border-white/5 grid gap-2 animate-in slide-in-from-top-2 fade-in">
            
            {hasPriceWarning && (
               <div className="bg-orange-500/10 border border-orange-500/20 rounded p-2 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                     <TrendingUp size={12} className="text-orange-500"/>
                     <span className="text-[9px] text-gray-300 font-bold italic">
                        DB: <span className="text-white">Rp {Math.round(exactDbMatch.pricePerUnit).toLocaleString()}</span> vs Input: <span className="text-orange-400">Rp {Math.round(currentUnitPrice).toLocaleString()}</span>
                     </span>
                  </div>
                  <button onClick={handleUseDbPrice} className="bg-[#161826] hover:bg-orange-500 hover:text-white border border-white/10 text-gray-300 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all">
                     PAKAI HARGA DB
                  </button>
               </div>
            )}

            {hasVariantWarning && (
               <div className="bg-blue-500/10 border border-blue-500/20 rounded p-2">
                  <div className="flex items-center gap-1.5 text-blue-500 mb-1.5">
                     <Split size={12} />
                     <span className="text-[9px] font-black uppercase italic tracking-wider">NAMA SAMA, BEDA UKURAN</span>
                  </div>
                  <div className="space-y-1">
                     {nameMatchDiffUnit.map((match: any) => (
                        <div key={match.id} className="flex justify-between items-center bg-[#161826]/50 p-1.5 rounded border border-white/5">
                           <span className="text-[9px] text-gray-300 font-bold italic">{match.name} <span className="text-blue-400">({match.unit})</span></span>
                           <div className="flex gap-1">
                              <button onClick={() => { onUpdate({ name: match.name, unit: item.unit, ingredientId: 'new' }); }} className="bg-blue-600 hover:bg-blue-500 text-white px-2 py-1 rounded text-[8px] font-black uppercase italic">+ VARIAN BARU</button>
                              <button onClick={() => onLinkToDb(match)} className="bg-white/5 hover:bg-white/10 text-gray-400 px-2 py-1 rounded text-[8px] font-black uppercase italic">UBAH KE {match.unit}</button>
                           </div>
                        </div>
                     ))}
                  </div>
               </div>
            )}

            {hasSimilarWarning && (
               <div className="bg-purple-500/10 border border-purple-500/20 rounded p-2">
                  <div className="flex items-center gap-1.5 text-purple-500 mb-1.5">
                     <Sparkles size={12} />
                     <span className="text-[9px] font-black uppercase italic tracking-wider">MIRIP DI DATABASE</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                     {similarItems.map((match: any) => (
                        <button 
                           key={match.id}
                           onClick={() => onLinkToDb(match)}
                           className="bg-[#161826] hover:bg-purple-600 hover:text-white border border-white/10 text-gray-300 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all flex items-center gap-1"
                        >
                           <LinkIcon size={8} /> {match.name} ({match.unit})
                        </button>
                     ))}
                     <button 
                        onClick={() => setIsManualLinkOpen(true)}
                        className="bg-[#161826] hover:bg-gray-600 hover:text-white border border-white/10 text-gray-400 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all flex items-center gap-1"
                     >
                        <Search size={8} /> PILIH MANUAL
                     </button>
                  </div>
               </div>
            )}

            {isManualLinkOpen && (
               <div className="bg-[#10121f] p-2 rounded border border-white/10 animate-in fade-in">
                  <div className="flex items-center justify-between mb-1.5">
                     <span className="text-[9px] font-black text-gray-500 uppercase italic flex items-center gap-1"><Database size={10}/> KOREKSI / LINK MANUAL</span>
                     <button onClick={()=>setIsManualLinkOpen(false)} className="text-gray-600 hover:text-white"><X size={10}/></button>
                  </div>
                  <select 
                     className="w-full bg-[#161826] border border-white/10 rounded px-2 py-1.5 text-white font-bold text-[10px] uppercase outline-none focus:border-orange-500/50"
                     onChange={e => {
                        if (e.target.value === "CREATE_NEW") {
                           onUpdate({ ingredientId: 'new' });
                        } else {
                           const selected = ingredients.find((ing: any) => ing.id === e.target.value); 
                           if (selected) onLinkToDb(selected); 
                        }
                        setIsManualLinkOpen(false);
                     }}
                     value={exactDbMatch ? exactDbMatch.id : (item.ingredientId || "")}
                  >
                     <option value="" disabled>-- PILIH ITEM DARI DATABASE --</option>
                     <option value="CREATE_NEW" className="text-orange-500 font-bold bg-orange-900/20"> + STATUS: ITEM BARU (BELUM ADA DI DB)</option>
                     
                     {/* Added Sophisticated AI Recommendations Group */}
                     {similarItems.length > 0 && (
                        <optgroup label="REKOMENDASI AI (KEMIRIPAN NAMA)">
                           {similarItems.map(i => (
                              <option key={`rec-${i.id}`} value={i.id}>✨ {i.name.toUpperCase()} ({i.unit})</option>
                           ))}
                        </optgroup>
                     )}

                     <optgroup label="SEMUA BAHAN">
                        {ingredients.sort((a,b)=>a.name.localeCompare(b.name)).map((ing) => (
                            <option key={ing.id} value={ing.id}>{ing.name.toUpperCase()} ({ing.unit})</option>
                        ))}
                     </optgroup>
                  </select>
               </div>
            )}
         </div>
      )}
    </div>
  );
};

export default IngredientPreviewCard;