import React, { useState, useEffect } from 'react';
import { Loader2, Sparkles, BookPlus, Save, AlertTriangle } from 'lucide-react';
import RecipeIngredientCard from './RecipeIngredientCard';
import { Recipe, Ingredient } from '../types';

interface Props {
    ingredients: Ingredient[];
    onSaveRecipe: (r: Recipe) => void;
    notify: (msg: string) => void;
    hubData: any;
    setHubData: any;
    onStartAnalysis: (type: string, text: string, currentIngredients: Ingredient[]) => void;
    processState: { active: boolean };
}

const RecipeHub: React.FC<Props> = ({ ingredients, onSaveRecipe, notify, hubData, setHubData, onStartAnalysis, processState }) => {
   const [formData, setFormData] = useState<any>(null);

   useEffect(() => {
      if (hubData.parsedRecipe) {
         setFormData(hubData.parsedRecipe);
      }
   }, [hubData.parsedRecipe]);

   const handleUpdateForm = (field: string, value: any) => {
      setFormData((prev: any) => ({ ...prev, [field]: value }));
   };

   const handleUpdateIngredient = (index: number, updates: any) => {
      if (!formData) return;
      const newItems = [...formData.items];
      newItems[index] = { ...newItems[index], ...updates };
      setFormData({ ...formData, items: newItems });
   };

   const handleRemoveIngredient = (index: number) => {
      if (!formData) return;
      setFormData({ ...formData, items: formData.items.filter((_: any, i: number) => i !== index) });
   };

   const handleLinkToDb = (index: number, dbItem: any) => {
      handleUpdateIngredient(index, { ingredientId: dbItem.id });
   };

   const handleSave = () => {
      if (!formData) return;
      const newRecipe: Recipe = {
         id: crypto.randomUUID(),
         ...formData
      };
      onSaveRecipe(newRecipe);
      setHubData({ rawText: '', parsedRecipe: null });
      setFormData(null);
      notify("Resep berhasil disimpan!");
   };

   const unlinkedCount = formData?.items?.filter((item: any) => !item.ingredientId).length || 0;

   return (
    <div className="animate-in fade-in duration-500 max-w-[1800px] mx-auto">
       <div className="flex items-center gap-3 mb-8">
          <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
          <div>
             <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">RESEP HUB</h2>
             <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">AI RECIPE PARSER</p>
          </div>
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-[#0d0f1a] p-6 rounded-3xl border border-white/5 shadow-xl flex flex-col">
             <div className="flex justify-between items-center mb-4">
                <h4 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest">INPUT TEKS RESEP</h4>
             </div>
             <textarea
                className="flex-1 w-full bg-transparent text-gray-300 text-sm font-medium outline-none resize-none placeholder:text-gray-700 min-h-[300px]"
                placeholder="Tempel teks resep lengkap (bahan & cara masak) di sini...&#10;Contoh:&#10;Nasi Goreng Spesial&#10;Porsi: 5&#10;Harga Jual: 25000&#10;Bahan:&#10;- Nasi 1kg&#10;- Telur 5 butir&#10;Cara membuat: ..."
                value={hubData.rawText}
                onChange={(e) => setHubData({ ...hubData, rawText: e.target.value })}
             />
             <div className="mt-4 pt-4 border-t border-white/5 flex justify-end">
                <button 
                  onClick={() => onStartAnalysis('RECIPE', hubData.rawText, ingredients)}
                  disabled={!hubData.rawText || processState.active}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-black uppercase italic text-[11px] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg flex items-center gap-2"
                >
                   {processState.active ? <Loader2 className="animate-spin" size={14}/> : <Sparkles size={14}/>}
                   ANALISA RESEP
                </button>
             </div>
          </div>

          <div className="bg-[#0d0f1a] p-6 rounded-3xl border border-white/5 shadow-xl h-[600px] flex flex-col relative overflow-hidden">
             {!formData ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-700 opacity-50">
                   <BookPlus size={48} className="mb-4 stroke-1"/>
                   <p className="text-[10px] font-black uppercase italic tracking-widest">HASIL ANALISA AKAN MUNCUL DISINI</p>
                </div>
             ) : (
                <div className="flex flex-col h-full animate-in slide-in-from-bottom-4 fade-in">
                   <div className="flex justify-between items-start mb-6 border-b border-white/5 pb-4">
                      <div className="flex-1">
                         <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1 block">NAMA RESEP</label>
                         <input 
                           className="w-full bg-transparent text-2xl font-black text-white italic uppercase outline-none placeholder:text-gray-700" 
                           value={formData.name} 
                           onChange={(e) => handleUpdateForm('name', e.target.value)}
                           placeholder="NAMA RESEP"
                        />
                      </div>
                   </div>

                   <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                         <div className="bg-[#161826] p-3 rounded-xl border border-white/5">
                            <label className="text-[9px] text-orange-500 font-bold uppercase italic mb-1 block">HARGA JUAL</label>
                            <input 
                              type="number"
                              className="w-full bg-transparent text-white font-black text-lg outline-none"
                              value={formData.sellingPrice}
                              onChange={(e) => handleUpdateForm('sellingPrice', parseFloat(e.target.value) || 0)}
                            />
                         </div>
                         <div className="bg-[#161826] p-3 rounded-xl border border-white/5">
                            <label className="text-[9px] text-orange-500 font-bold uppercase italic mb-1 block">PORSI</label>
                            <input 
                              type="number"
                              className="w-full bg-transparent text-white font-black text-lg outline-none"
                              value={formData.basePortion}
                              onChange={(e) => handleUpdateForm('basePortion', parseFloat(e.target.value) || 0)}
                            />
                         </div>
                      </div>

                      <div>
                         <div className="flex justify-between items-end mb-2">
                            <h5 className="text-[10px] text-gray-500 font-black uppercase italic tracking-widest">BAHAN-BAHAN ({formData.items?.length || 0})</h5>
                            {unlinkedCount > 0 && <span className="text-[9px] text-red-500 font-bold animate-pulse">{unlinkedCount} BELUM TERHUBUNG</span>}
                         </div>
                         <div className="space-y-2">
                            {formData.items?.map((item: any, idx: number) => (
                               <RecipeIngredientCard 
                                  key={idx}
                                  index={idx}
                                  item={item}
                                  ingredients={ingredients}
                                  onUpdate={(updates: any) => handleUpdateIngredient(idx, updates)}
                                  onRemove={() => handleRemoveIngredient(idx)}
                                  onLinkToDb={(dbItem: any) => handleLinkToDb(idx, dbItem)}
                               />
                            ))}
                         </div>
                      </div>

                      <div>
                         <h5 className="text-[10px] text-gray-500 font-black uppercase italic tracking-widest mb-2">INSTRUKSI</h5>
                         <textarea 
                           className="w-full bg-[#161826] border border-white/5 rounded-xl p-3 text-gray-300 text-xs leading-relaxed outline-none min-h-[100px]"
                           value={formData.instructions}
                           onChange={(e) => handleUpdateForm('instructions', e.target.value)}
                         />
                      </div>
                   </div>

                   <div className="pt-4 border-t border-white/5 mt-2">
                      {unlinkedCount > 0 ? (
                         <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center gap-3">
                             <div className="text-red-500"><AlertTriangle size={20}/></div>
                             <div className="flex-1">
                                <p className="text-[10px] font-black text-red-500 uppercase italic">TIDAK BISA MENYIMPAN</p>
                                <p className="text-[9px] text-gray-400">Harap hubungkan semua bahan ke database terlebih dahulu atau hapus bahan yang tidak dikenal.</p>
                             </div>
                         </div>
                      ) : (
                         <button 
                           onClick={handleSave}
                           className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center justify-center gap-2 transition-all"
                         >
                            <Save size={16}/> SIMPAN RESEP
                         </button>
                      )}
                   </div>
                </div>
             )}
          </div>
       </div>
    </div>
   );
};

export default RecipeHub;