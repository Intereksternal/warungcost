import React, { useState, useMemo } from 'react';
import { ChevronDown, ArrowUpRight, TrendingDown, Edit3, Save, X, ArrowRight } from 'lucide-react';
import { Recipe, Ingredient } from '../types';

interface Props {
    recipes: Recipe[];
    ingredients: Ingredient[];
    slots: any; // Ingredient Slots
    activeSlot: number | null;
    recipeSlots: any; // Recipe Slots
    onUpdateRecipe: (r: Recipe) => void;
}

const ComparePage: React.FC<Props> = ({ recipes, ingredients, slots, activeSlot, recipeSlots, onUpdateRecipe }) => {
   // Format: "sourceType:id" -> "current:0", "slot:1", "recipeslot:1"
   // For Simplicity, we define Source as an object containing both Recipe source and Ingredient source.
   // But to keep UI simple as per request, we allow selecting "Slot".
   
   // Expanded logic:
   // Source Left: { recipeSource: 'current'|slotId, ingredientSource: 'current'|slotId }
   // Right now, the selector handles Ingredients. The prompt asked to choose RECIPE slot too.
   
   const [leftConfig, setLeftConfig] = useState<{rec: string, ing: string}>({ rec: 'current', ing: activeSlot ? activeSlot.toString() : '1' });
   const [rightConfig, setRightConfig] = useState<{rec: string, ing: string}>({ rec: 'current', ing: 'current' });
   
   // Batch Edit State
   const [isEditMode, setIsEditMode] = useState(false);
   const [editingPrices, setEditingPrices] = useState<{[key:string]: number}>({});

   const getIngredients = (source: string) => {
      if (source === 'current') return ingredients;
      const slot = slots[parseInt(source)];
      if (!slot) return [];
      return Array.isArray(slot) ? slot : slot.data || [];
   };

   const getRecipes = (source: string) => {
       if (source === 'current') return recipes;
       const slot = recipeSlots[parseInt(source)];
       return slot ? slot.data : [];
   };

   // Helper to find a recipe in a specific list by name (since IDs might change if re-created, or use ID if consistent)
   // Assuming ID persistence across slots if using same DB seed, but name is safer for "Concept" comparison across time.
   const findRecipe = (list: Recipe[], id: string, name: string) => {
       return list.find(r => r.id === id) || list.find(r => r.name === name);
   };

   const calculateRecipe = (recipe: Recipe, ingList: any[]) => {
      let totalCost = 0;
      recipe.items.forEach((item: any) => {
         const ing = ingList.find((i: any) => i.id === item.ingredientId);
         if (ing) {
            totalCost += ing.pricePerUnit * item.amount;
         }
      });
      const hpp = recipe.basePortion > 0 ? totalCost / recipe.basePortion : 0;
      return { hpp, count: ingList.length };
   };

   // Prepare data for rendering
   const rowData = useMemo(() => {
        // We iterate over "Current" recipes as the master list for rows to display
        // If user selects a Recipe Slot on Left, we map those to the current rows.
        
        const masterList = recipes; 

        return masterList.map(masterRecipe => {
            const leftRecipeList = getRecipes(leftConfig.rec);
            const rightRecipeList = getRecipes(rightConfig.rec);
            
            const leftRecipe = findRecipe(leftRecipeList, masterRecipe.id, masterRecipe.name);
            const rightRecipe = findRecipe(rightRecipeList, masterRecipe.id, masterRecipe.name);

            // If recipe doesn't exist in that slot, return null stats
            const leftIngs = getIngredients(leftConfig.ing);
            const rightIngs = getIngredients(rightConfig.ing);

            const left = leftRecipe ? calculateRecipe(leftRecipe, leftIngs) : { hpp: 0, count: 0 };
            const right = rightRecipe ? calculateRecipe(rightRecipe, rightIngs) : { hpp: 0, count: 0 };
            
            const currentPrice = masterRecipe.sellingPrice;
            const newPrice = editingPrices[masterRecipe.id] !== undefined ? editingPrices[masterRecipe.id] : currentPrice;
            const isModified = newPrice !== currentPrice;

            const oldProfitLeft = currentPrice - left.hpp;
            const oldProfitRight = currentPrice - right.hpp;

            const modalDiff = right.hpp - left.hpp; 
            const modalPercentDiff = left.hpp > 0 ? (modalDiff / left.hpp) * 100 : 0;

            const profitDiffNormal = oldProfitRight - oldProfitLeft;
            const profitPercentNormal = oldProfitLeft !== 0 ? (profitDiffNormal / Math.abs(oldProfitLeft)) * 100 : 0;

            const priceDiff = newPrice - currentPrice;
            const priceChangePercent = currentPrice !== 0 ? (priceDiff / currentPrice) * 100 : 0;

            return {
                recipe: masterRecipe,
                left,
                right,
                leftRecipeFound: !!leftRecipe,
                rightRecipeFound: !!rightRecipe,
                currentPrice,
                newPrice,
                isModified,
                oldProfitLeft,
                oldProfitRight,
                modalDiff,
                modalPercentDiff,
                profitDiffNormal,
                profitPercentNormal,
                priceDiff,
                priceChangePercent
            };
        });
   }, [recipes, leftConfig, rightConfig, editingPrices, ingredients, slots, recipeSlots]);

   const handlePriceChange = (recipeId: string, val: string) => {
      const num = parseFloat(val);
      setEditingPrices(prev => ({
          ...prev, 
          [recipeId]: isNaN(num) ? 0 : num
      }));
   };

   const handleBatchSave = () => {
       let updateCount = 0;
       rowData.forEach(row => {
           if (row.isModified) {
               onUpdateRecipe({ ...row.recipe, sellingPrice: row.newPrice });
               updateCount++;
           }
       });
       if (updateCount > 0) {
           setEditingPrices({});
           setIsEditMode(false);
       }
   };

   const Selector = ({ label, config, setConfig }: { label: string, config: {rec:string, ing:string}, setConfig: any }) => (
        <div className="relative group bg-[#161826] p-3 rounded-xl border border-white/10">
            <label className="text-[9px] font-black text-orange-500 uppercase italic tracking-widest mb-2 block">{label}</label>
            <div className="grid grid-cols-2 gap-2">
                <div>
                    <span className="text-[8px] text-gray-500 font-bold block mb-1">DATA RESEP (KOMPOSISI)</span>
                    <div className="relative">
                        <select 
                            className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[10px] uppercase outline-none appearance-none cursor-pointer"
                            value={config.rec}
                            onChange={(e) => setConfig({...config, rec: e.target.value})}
                        >
                            <option value="current">RESEP SEKARANG</option>
                            {[1, 2, 3, 4, 5].map(i => {
                                const slot = recipeSlots[i];
                                return <option key={i} value={i.toString()}>SLOT {i} {slot ? `(${new Date(slot.date).toLocaleDateString()})` : '(KOSONG)'}</option>;
                            })}
                        </select>
                         <div className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"><ChevronDown size={10}/></div>
                    </div>
                </div>
                <div>
                    <span className="text-[8px] text-gray-500 font-bold block mb-1">DATA BAHAN (HARGA)</span>
                    <div className="relative">
                        <select 
                            className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[10px] uppercase outline-none appearance-none cursor-pointer"
                            value={config.ing}
                            onChange={(e) => setConfig({...config, ing: e.target.value})}
                        >
                            <option value="current">HARGA SEKARANG</option>
                            {[1, 2, 3, 4, 5].map(i => {
                                const slot = slots[i];
                                const hasData = !!slot;
                                const isNewFormat = hasData && !Array.isArray(slot);
                                return <option key={i} value={i.toString()}>SLOT {i} {hasData ? `(${isNewFormat ? new Date(slot.date).toLocaleDateString() : 'Old'})` : '(KOSONG)'}</option>;
                            })}
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"><ChevronDown size={10}/></div>
                    </div>
                </div>
            </div>
        </div>
   );

   const modifiedCount = rowData.filter(r => r.isModified).length;

   return (
      <div className="animate-in fade-in duration-500 w-full pr-4 pb-20">
         {/* HEADER */}
         <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
               <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
               <div>
                  <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">PEMBANDING</h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">KOMPARASI SLOT & WAKTU</p>
               </div>
            </div>

            <div className="flex items-center gap-2">
                {!isEditMode ? (
                    <button 
                        onClick={() => setIsEditMode(true)}
                        className="bg-[#161826] hover:bg-orange-500 hover:text-white border border-white/10 text-gray-300 px-6 py-3 rounded-xl font-black uppercase italic text-[11px] transition-all flex items-center gap-2 shadow-lg"
                    >
                        <Edit3 size={14}/> EDIT HARGA JUAL
                    </button>
                ) : (
                    <div className="flex items-center gap-2 animate-in slide-in-from-right-4 fade-in">
                        <span className="text-[10px] font-bold text-orange-500 uppercase italic mr-2 hidden md:block">
                            {modifiedCount} PERUBAHAN
                        </span>
                        <button 
                            onClick={() => { setEditingPrices({}); setIsEditMode(false); }}
                            className="bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 px-4 py-3 rounded-xl font-black uppercase italic text-[11px] transition-all flex items-center gap-2"
                        >
                            <X size={14}/> BATAL
                        </button>
                        <button 
                            onClick={handleBatchSave}
                            disabled={modifiedCount === 0}
                            className={`px-6 py-3 rounded-xl font-black uppercase italic text-[11px] transition-all flex items-center gap-2 shadow-lg ${modifiedCount > 0 ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-white/5 text-gray-600 cursor-not-allowed'}`}
                        >
                            <Save size={14}/> SIMPAN
                        </button>
                    </div>
                )}
            </div>
         </div>

         {/* SOURCE SELECTORS */}
         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 sticky top-0 z-40 bg-[#07080d]/95 backdrop-blur-xl p-4 -mx-4 border-b border-white/5 shadow-2xl">
             <Selector label="SUMBER KIRI (REF)" config={leftConfig} setConfig={setLeftConfig} />
             <Selector label="SUMBER KANAN (TARGET)" config={rightConfig} setConfig={setRightConfig} />
         </div>

         {/* TABLE HEADERS */}
         <div className="hidden xl:grid grid-cols-12 gap-2 px-4 py-2 text-[9px] font-black text-gray-500 uppercase italic tracking-widest border-b border-white/5 mb-2">
             <div className="col-span-2">RESEP</div>
             <div className="col-span-2 text-center bg-white/5 rounded mx-1">DATA KIRI (REF)</div>
             <div className="col-span-2 text-center bg-white/5 rounded mx-1">DATA KANAN (TARGET)</div>
             <div className="col-span-3 text-center">{isEditMode ? 'EDIT HARGA' : 'HARGA JUAL'}</div>
             <div className="col-span-3 text-right">{isEditMode ? 'SIMULASI PERUBAHAN' : 'ANALISA PERBEDAAN'}</div>
         </div>

         {/* ROWS */}
         <div className="space-y-2">
            {rowData.map((row) => {
               if(!row.leftRecipeFound && !row.rightRecipeFound) return null;

               const isModalUp = row.modalDiff > 0;
               const displayProfitDiff = row.profitDiffNormal;
               const displayProfitPercent = row.profitPercentNormal;
               const isProfitUp = displayProfitDiff > 0;
               const isPriceUp = row.priceDiff > 0;

               return (
                  <div key={row.recipe.id} className={`bg-[#0d0f1a] border rounded-xl p-4 transition-all hover:border-orange-500/30 group relative grid grid-cols-1 xl:grid-cols-12 gap-4 items-center ${row.isModified ? 'border-orange-500/40 bg-orange-500/[0.02]' : 'border-white/5'}`}>
                     
                     {/* 1. RECIPE NAME */}
                     <div className="col-span-1 xl:col-span-2 min-w-0">
                        <div className="flex items-center gap-2">
                            <h3 className="text-white font-black italic text-sm uppercase truncate" title={row.recipe.name}>
                                {row.recipe.name}
                            </h3>
                            {row.isModified && <span className="text-[8px] bg-orange-500 text-black px-1.5 rounded font-black uppercase">DIUBAH</span>}
                        </div>
                     </div>

                     {/* 2. LEFT DATA (REF) */}
                     <div className="col-span-1 xl:col-span-2 bg-black/20 p-2 rounded-lg border border-white/5 flex justify-between xl:block text-center">
                        {row.leftRecipeFound ? (
                            <>
                                <div className="xl:mb-1">
                                    <div className="text-[8px] text-gray-600 font-bold uppercase">MODAL</div>
                                    <div className="text-[10px] text-gray-400 font-mono">Rp {Math.round(row.left.hpp).toLocaleString()}</div>
                                </div>
                                <div>
                                    <div className="text-[8px] text-gray-600 font-bold uppercase">LABA</div>
                                    <div className="text-[11px] text-gray-300 font-mono font-bold">Rp {Math.round(row.oldProfitLeft).toLocaleString()}</div>
                                </div>
                            </>
                        ) : <span className="text-[9px] text-gray-600 italic">TIDAK ADA DATA</span>}
                     </div>

                     {/* 3. RIGHT DATA (TARGET) */}
                     <div className="col-span-1 xl:col-span-2 bg-black/20 p-2 rounded-lg border border-white/5 flex justify-between xl:block text-center relative">
                        {row.rightRecipeFound ? (
                            <>
                                {!isEditMode && row.leftRecipeFound && (
                                    <div className={`absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center border-2 border-[#0d0f1a] z-10 ${isModalUp ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
                                        {isModalUp ? <ArrowUpRight size={12}/> : <TrendingDown size={12}/>}
                                    </div>
                                )}
                                <div className="xl:mb-1">
                                    <div className="text-[8px] text-gray-600 font-bold uppercase">MODAL</div>
                                    <div className={`text-[10px] font-mono ${!isEditMode && isModalUp ? 'text-red-400' : 'text-gray-400'}`}>
                                        Rp {Math.round(row.right.hpp).toLocaleString()}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[8px] text-gray-600 font-bold uppercase">LABA</div>
                                    <div className="text-[11px] text-gray-300 font-mono font-bold">Rp {Math.round(row.oldProfitRight).toLocaleString()}</div>
                                </div>
                            </>
                        ) : <span className="text-[9px] text-gray-600 italic">TIDAK ADA DATA</span>}
                     </div>

                     {/* 4. PRICE / INPUT */}
                     <div className="col-span-1 xl:col-span-3 flex items-center justify-center bg-white/[0.02] rounded-lg p-2 border border-white/5 h-full">
                        {isEditMode ? (
                            <div className="flex items-center gap-4 w-full px-2">
                                <div className="text-right min-w-[80px]">
                                    <div className="text-[8px] text-gray-500 font-black uppercase">LAMA</div>
                                    <div className="text-lg font-black text-gray-400 decoration-white/10">
                                        {row.currentPrice.toLocaleString()}
                                    </div>
                                </div>
                                <div className="flex-1">
                                    <input 
                                        type="number"
                                        placeholder="HARGA BARU"
                                        className={`w-full bg-[#161826] border rounded-lg px-3 py-2 text-center font-black italic text-lg outline-none focus:border-orange-500 focus:text-white transition-colors ${row.isModified ? 'border-orange-500 text-orange-500' : 'border-white/10 text-gray-300'}`}
                                        value={row.newPrice}
                                        onChange={(e) => handlePriceChange(row.recipe.id, e.target.value)}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="text-center">
                                <div className="text-lg font-black italic text-white">Rp {row.currentPrice.toLocaleString()}</div>
                            </div>
                        )}
                     </div>
                     
                     {/* 5. ANALYSIS */}
                     <div className="col-span-1 xl:col-span-3 flex items-center justify-end h-full">
                        {isEditMode ? (
                             <div className="flex items-center justify-end gap-6 w-full pr-2">
                                 <div className="text-right">
                                     <div className="text-[8px] text-gray-500 font-bold uppercase">JARAK HARGA</div>
                                     <div className={`text-xl font-black italic ${isPriceUp ? 'text-green-500' : row.priceDiff < 0 ? 'text-red-500' : 'text-gray-500'}`}>
                                         {row.priceDiff > 0 ? '+' : ''}{row.priceDiff.toLocaleString()}
                                     </div>
                                 </div>
                                 <div className="text-right">
                                     <div className="text-[8px] text-gray-500 font-bold uppercase">PERSENTASE</div>
                                      <div className={`text-xl font-black italic leading-none ${isPriceUp ? 'text-green-500' : row.priceDiff < 0 ? 'text-red-500' : 'text-gray-600'}`}>
                                          {Math.abs(row.priceChangePercent).toFixed(1)}%
                                      </div>
                                 </div>
                             </div>
                        ) : (
                             <div className="flex items-center justify-end gap-4 w-full pr-2">
                                <div className={`text-right min-w-[80px]`}>
                                    <div className="text-[8px] text-gray-500 font-bold uppercase">SELISIH MODAL</div>
                                    <div className={`text-xl font-black italic ${isModalUp ? 'text-red-500' : 'text-green-500'}`}>
                                        {isModalUp ? '+' : ''} {Math.round(row.modalDiff).toLocaleString()}
                                    </div>
                                    <div className={`text-[10px] font-black italic ${isModalUp ? 'text-red-400' : 'text-green-400'}`}>
                                        {row.modalDiff !== 0 ? `(${isModalUp ? '+' : ''}${row.modalPercentDiff.toFixed(1)}%)` : ''}
                                    </div>
                                </div>

                                <div className="text-right min-w-[100px]">
                                   {Math.abs(displayProfitDiff) < 1 ? (
                                      <span className="text-gray-600 font-black italic text-xs">--</span>
                                   ) : (
                                      <>
                                         <div className="text-[8px] text-gray-500 font-bold uppercase">
                                            SELISIH LABA
                                         </div>
                                         <div className={`text-xl font-black italic ${isProfitUp ? 'text-green-500' : 'text-red-500'}`}>
                                            {isProfitUp ? '+' : ''} {Math.round(displayProfitDiff).toLocaleString()}
                                         </div>
                                         <div className="flex items-center justify-end gap-1">
                                            {isProfitUp ? <ArrowUpRight size={12} className="text-green-500"/> : <TrendingDown size={12} className="text-red-500"/>}
                                            <div className={`text-[10px] font-black italic ${isProfitUp ? 'text-green-400' : 'text-red-400'}`}>
                                                {Math.abs(displayProfitPercent).toFixed(1)}%
                                            </div>
                                         </div>
                                      </>
                                   )}
                                </div>
                             </div>
                        )}
                     </div>

                  </div>
               );
            })}
         </div>

         {rowData.length === 0 && (
             <div className="text-center py-20 text-gray-600">
                 <p className="text-xs font-bold uppercase tracking-widest">TIDAK ADA RESEP UNTUK DIBANDINGKAN</p>
             </div>
         )}
      </div>
   );
};

export default ComparePage;