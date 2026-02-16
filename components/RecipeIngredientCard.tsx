import React, { useState, useMemo, useEffect } from 'react';
import { Link as LinkIcon, Database, Trash2, Split, Sparkles, Search, X } from 'lucide-react';
import { Ingredient, RecipeItem } from '../types';

interface Props {
    item: RecipeItem;
    index: number;
    ingredients: Ingredient[];
    onUpdate: (updates: Partial<RecipeItem>) => void;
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

const normalizeText = (text: string) => {
    return text.toLowerCase().trim()
        .replace(/cabe/g, 'cabai')
        .replace(/telor/g, 'telur')
        .replace(/bwang/g, 'bawang');
};

const RecipeIngredientCard: React.FC<Props> = ({ item, index, ingredients, onUpdate, onRemove, onLinkToDb }) => {
   const [isManualLinkOpen, setIsManualLinkOpen] = useState(false);
   
   // 1. Exact Match
   const exactDbMatch = useMemo(() => {
     if (item.ingredientId && item.ingredientId !== 'new') {
       const found = ingredients.find((i) => i.id === item.ingredientId);
       if (found) return found;
     }
     const lowerName = normalizeText(item.name || '');
     const lowerUnit = (item.unit || '').toLowerCase().trim();
     return ingredients.find((i) => 
       normalizeText(i.name) === lowerName && 
       i.unit.toLowerCase().trim() === lowerUnit
     );
   }, [item.ingredientId, item.name, item.unit, ingredients]);
 
   // 2. Name Match (Variant - Same name diff unit)
   const nameMatchDiffUnit = useMemo(() => {
      if (exactDbMatch) return [];
      const lowerName = normalizeText(item.name || '');
      return ingredients.filter((i) => normalizeText(i.name) === lowerName);
   }, [item.name, exactDbMatch, ingredients]);
 
   // 3. Smart/Aggressive Fuzzy Match
   const similarItems = useMemo(() => {
      if (exactDbMatch || nameMatchDiffUnit.length > 0) return [];
      
      const rawName = (item.name || '').toLowerCase().trim();
      const normName = normalizeText(rawName);
      
      if(normName.length < 2) return [];
      
      return ingredients.filter((i) => {
         const iNameRaw = i.name.toLowerCase();
         const iNameNorm = normalizeText(i.name);
         
         // A. Substring / Partial Match (Aggressive)
         // Matches if "cabe" is inside "cabai rawit" (after normalization)
         // OR if "dada ayam" contains "ayam"
         if (iNameNorm.includes(normName) || normName.includes(iNameNorm)) return true;
         
         // B. Fuzzy Match (Levenshtein) on normalized text
         const dist = getLevenshteinDistance(normName, iNameNorm);
         const maxLen = Math.max(normName.length, iNameNorm.length);
         // Allow tolerance
         return dist <= Math.min(3, Math.ceil(maxLen * 0.4)); 
      }).slice(0, 5); // Increased to top 5 matches
   }, [item.name, exactDbMatch, nameMatchDiffUnit, ingredients]);
 
   const hasVariantWarning = !exactDbMatch && nameMatchDiffUnit.length > 0;
   const hasSimilarWarning = !exactDbMatch && similarItems.length > 0;
   const hasRecommendations = hasVariantWarning || hasSimilarWarning;
 
   useEffect(() => {
      if (exactDbMatch && !item.ingredientId) {
         onUpdate({ ingredientId: exactDbMatch.id });
      }
   }, [exactDbMatch, item.ingredientId, onUpdate]);
 
   return (
     <div className={`bg-[#161826] border ${exactDbMatch ? 'border-green-500/20' : hasRecommendations ? 'border-orange-500/50' : 'border-red-500/30'} rounded-xl p-3 mb-2 relative transition-all group`}>
       <div className="flex items-center gap-3">
          <div className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold ${exactDbMatch ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>#{index + 1}</div>
          
          <div className="flex-1 min-w-[80px]">
             <div className="flex gap-2">
                <input 
                   className={`w-full bg-transparent font-bold text-[11px] uppercase outline-none placeholder:text-gray-600 ${exactDbMatch ? 'text-white' : 'text-red-300'}`}
                   value={item.name} 
                   onChange={e => onUpdate({name: e.target.value})}
                   placeholder="NAMA BAHAN"
                />
             </div>
             <div className="flex gap-1 mt-1">
                <input 
                   type="number"
                   className="w-12 bg-black/20 rounded px-1 text-orange-500 font-bold text-[10px] outline-none text-center" 
                   value={item.amount || ''} 
                   onChange={e => onUpdate({amount: Number(e.target.value)})}
                   placeholder="JML"
                />
                <input 
                   className="w-12 bg-black/20 rounded px-1 text-gray-400 font-bold text-[10px] outline-none text-center uppercase" 
                   value={item.unit} 
                   onChange={e => onUpdate({unit: e.target.value})}
                   placeholder="SAT"
                />
             </div>
          </div>
 
          <button 
            onClick={() => setIsManualLinkOpen(!isManualLinkOpen)}
            className={`w-8 h-8 flex items-center justify-center rounded border transition-all ${
              exactDbMatch 
                ? 'bg-green-500/10 border-green-500/30 text-green-500 hover:bg-green-500/20' 
                : hasRecommendations 
                  ? 'bg-orange-500/10 border-orange-500/50 text-orange-500 animate-pulse hover:bg-orange-500/20'
                  : 'bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-500/20'
            }`}
            title={exactDbMatch ? "Terhubung ke Database" : "Belum Terhubung"}
          >
             {exactDbMatch ? <LinkIcon size={12}/> : <Database size={12}/>}
          </button>
 
          <button onClick={onRemove} className="text-gray-600 hover:text-red-500 transition-colors">
            <Trash2 size={14} />
          </button>
       </div>
 
       {(isManualLinkOpen || hasRecommendations) && (
          <div className="mt-3 pt-2 border-t border-white/5 grid gap-2 animate-in slide-in-from-top-2 fade-in">
             {!exactDbMatch && !hasRecommendations && (
                 <p className="text-[9px] text-red-400 font-bold italic text-center">TIDAK DITEMUKAN DI DATABASE</p>
             )}

             {hasVariantWarning && (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded p-2">
                   <div className="flex items-center gap-1.5 text-blue-500 mb-1.5">
                      <Split size={12} />
                      <span className="text-[9px] font-black uppercase italic tracking-wider">SARAN: NAMA SAMA</span>
                   </div>
                   <div className="flex flex-wrap gap-1.5">
                      {nameMatchDiffUnit.map((match: any) => (
                         <button key={match.id} onClick={() => onLinkToDb(match)} className="bg-blue-600/20 hover:bg-blue-600 hover:text-white text-blue-300 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all flex items-center gap-1">
                            <LinkIcon size={8} /> PILIH: {match.name} ({match.unit})
                         </button>
                      ))}
                   </div>
                </div>
             )}
 
             {hasSimilarWarning && (
                <div className="bg-purple-500/10 border border-purple-500/20 rounded p-2">
                   <div className="flex items-center gap-1.5 text-purple-500 mb-1.5">
                      <Sparkles size={12} />
                      <span className="text-[9px] font-black uppercase italic tracking-wider">SARAN: MIRIP / PARTIAL</span>
                   </div>
                   <div className="flex flex-wrap gap-1.5">
                      {similarItems.map((match: any) => (
                         <button key={match.id} onClick={() => onLinkToDb(match)} className="bg-purple-600/20 hover:bg-purple-600 hover:text-white text-purple-300 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all flex items-center gap-1">
                            <LinkIcon size={8} /> {match.name} ({match.unit})
                         </button>
                      ))}
                   </div>
                </div>
             )}
            
            {/* Show manual select button if there are suggestions but user wants to search something else, or if no suggestions */}
             <button 
                onClick={() => setIsManualLinkOpen(true)}
                className={`bg-[#161826] hover:bg-gray-600 hover:text-white border border-white/10 text-gray-400 px-2 py-1 rounded text-[8px] font-black uppercase italic transition-all flex items-center justify-center gap-1 ${isManualLinkOpen ? 'hidden' : ''}`}
                >
                <Search size={8} /> CARI / PILIH MANUAL DARI LIST
            </button>
 
             {isManualLinkOpen && (
                <div className="bg-[#10121f] p-2 rounded border border-white/10">
                   <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[9px] font-black text-gray-500 uppercase italic flex items-center gap-1"><Search size={10}/> CARI / LINK MANUAL</span>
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
                      <option value="" disabled>-- PILIH MANUAL DARI DB --</option>
                      
                      {/* Priority: Show similar items at the top of the dropdown too for convenience */}
                      {similarItems.length > 0 && (
                          <optgroup label="REKOMENDASI AI">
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

export default RecipeIngredientCard;