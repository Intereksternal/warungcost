import React, { useState, useEffect } from 'react';
import { Edit3, X, Save, ChevronDown, Trash2, Calendar, Users, DollarSign } from 'lucide-react';
import { Recipe, Ingredient } from '../types';

interface Props {
    recipe: Recipe;
    ingredients: Ingredient[];
    onClose: () => void;
    onSave: (recipe: Recipe) => void;
}

const EditRecipeModal: React.FC<Props> = ({ recipe, ingredients, onClose, onSave }) => {
  const [formData, setFormData] = useState<Recipe>({
      ...JSON.parse(JSON.stringify(recipe)),
      lastUpdated: recipe.lastUpdated || new Date().toISOString()
  });
  const [newIngId, setNewIngId] = useState('');
  const [newIngAmount, setNewIngAmount] = useState('');

  // Handle Date Input (YYYY-MM-DD to ISO)
  const handleDateChange = (dateStr: string) => {
      setFormData({ ...formData, lastUpdated: new Date(dateStr).toISOString() });
  };

  const calculateItemCost = (item: any) => {
    const ing = ingredients.find((i) => i.id === item.ingredientId);
    return ing ? ing.pricePerUnit * item.amount : 0;
  };

  const totalCost = formData.items.reduce((acc, item) => acc + calculateItemCost(item), 0);
  const costPerPortion = formData.basePortion > 0 ? totalCost / formData.basePortion : 0;
  
  // Financials based on Per Portion (stored in sellingPrice)
  const margin = formData.sellingPrice - costPerPortion;
  const marginPercent = formData.sellingPrice > 0 ? (margin / formData.sellingPrice) * 100 : 0;

  // Realtime Handlers
  const handlePortionChange = (val: number) => {
      // When portion changes, we keep the Unit Price constant (standard behavior), 
      // effectively changing the Total Batch Price.
      setFormData({ ...formData, basePortion: val });
  };

  const handleUnitPriceChange = (val: number) => {
      setFormData({ ...formData, sellingPrice: val });
  };

  const handleTotalPriceChange = (val: number) => {
      // Calculate unit price based on total / portion
      const newUnitPrice = formData.basePortion > 0 ? val / formData.basePortion : 0;
      setFormData({ ...formData, sellingPrice: newUnitPrice });
  };

  const handleUpdateItem = (index: number, updates: any) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], ...updates };
    setFormData({ ...formData, items: newItems });
  };

  const handleRemoveItem = (index: number) => {
    setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  };

  const handleAddItem = () => {
    if (!newIngId || !newIngAmount) return;
    const newItem = { ingredientId: newIngId, amount: parseFloat(newIngAmount) };
    setFormData({ ...formData, items: [...formData.items, newItem] });
    setNewIngId('');
    setNewIngAmount('');
  };

  return (
    <div className="fixed inset-0 z-[5000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative bg-[#0d0f1a] border border-white/10 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-white/5 flex flex-col md:flex-row justify-between items-start md:items-center bg-[#10121f] gap-4">
          <div className="flex-1 w-full">
            <div className="flex items-center justify-between w-full mb-2">
                <h4 className="text-orange-500 font-black italic uppercase text-[11px] tracking-[0.3em] flex items-center gap-2"><Edit3 size={12}/> MODE EDIT</h4>
                
                {/* Date Editor */}
                <div className="flex items-center gap-2 bg-black/30 px-3 py-1.5 rounded-lg border border-white/5">
                    <Calendar size={12} className="text-gray-500"/>
                    <input 
                        type="date" 
                        className="bg-transparent text-gray-400 text-[10px] font-bold uppercase outline-none"
                        value={formData.lastUpdated ? formData.lastUpdated.split('T')[0] : new Date().toISOString().split('T')[0]}
                        onChange={(e) => handleDateChange(e.target.value)}
                    />
                </div>
            </div>
            <input 
              type="text" 
              className="text-3xl font-black text-white italic uppercase bg-transparent outline-none placeholder:text-gray-700 w-full"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="NAMA RESEP"
            />
          </div>
          <button onClick={onClose} className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-gray-300 hover:text-white transition-colors border border-white/5 hover:bg-white/10 shrink-0"><X size={24}/></button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div className="bg-[#161826] p-6 rounded-3xl border border-white/5">
                 <h5 className="text-[10px] text-gray-500 font-black uppercase italic tracking-widest mb-4">PARAMETER HARGA & PORSI</h5>
                 
                 <div className="space-y-4">
                    {/* Portion Input */}
                    <div>
                       <label className="text-[9px] text-gray-500 font-bold uppercase italic mb-1 flex items-center gap-1"><Users size={10}/> JUMLAH PORSI (YIELD)</label>
                       <input 
                        type="number" 
                        className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white font-black italic outline-none focus:border-orange-500/50"
                        value={formData.basePortion}
                        onChange={(e) => handlePortionChange(parseFloat(e.target.value) || 0)}
                       />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        {/* Unit Price Input */}
                        <div>
                           <label className="text-[9px] text-orange-500 font-bold uppercase italic mb-1 flex items-center gap-1"><DollarSign size={10}/> HARGA / PORSI</label>
                           <input 
                            type="number" 
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-orange-500 font-black italic outline-none focus:border-orange-500/50"
                            value={formData.sellingPrice}
                            onChange={(e) => handleUnitPriceChange(parseFloat(e.target.value) || 0)}
                           />
                        </div>

                        {/* Total Price Input (Calculated/Sync) */}
                        <div>
                           <label className="text-[9px] text-blue-500 font-bold uppercase italic mb-1 flex items-center gap-1"><DollarSign size={10}/> TOTAL ({formData.basePortion} PORSI)</label>
                           <input 
                            type="number" 
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-blue-500 font-black italic outline-none focus:border-blue-500/50"
                            value={formData.sellingPrice * formData.basePortion}
                            onChange={(e) => handleTotalPriceChange(parseFloat(e.target.value) || 0)}
                           />
                        </div>
                    </div>
                 </div>
              </div>
              
              <div className="bg-[#161826] p-6 rounded-3xl border border-white/5 flex flex-col justify-center">
                 <div className="grid grid-cols-2 gap-4 text-center h-full">
                    <div className="p-4 bg-black/20 rounded-2xl flex flex-col justify-center">
                       <p className="text-[9px] text-gray-500 font-black uppercase italic tracking-widest mb-1">HPP PER PORSI</p>
                       <p className="text-xl font-black text-white italic">Rp {Math.round(costPerPortion).toLocaleString()}</p>
                       <p className="text-[8px] text-gray-600 mt-1">Total Modal: Rp {Math.round(totalCost).toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-black/20 rounded-2xl flex flex-col justify-center">
                       <p className="text-[9px] text-gray-500 font-black uppercase italic tracking-widest mb-1">MARGIN / PORSI</p>
                       <div className={`text-xl font-black italic ${margin >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                          Rp {Math.round(margin).toLocaleString()}
                       </div>
                       <span className={`text-[10px] font-bold ${marginPercent >= 30 ? 'text-green-600' : 'text-orange-600'}`}>({marginPercent.toFixed(1)}%)</span>
                    </div>
                 </div>
              </div>
           </div>

           <div className="mb-8">
              <div className="flex justify-between items-end mb-4">
                <h5 className="text-[10px] text-gray-500 font-black uppercase italic tracking-widest">KOMPOSISI BAHAN & BIAYA</h5>
                <p className="text-[9px] text-orange-500 font-bold uppercase italic">TOTAL BAHAN: Rp {Math.round(totalCost).toLocaleString()}</p>
              </div>
              
              <div className="bg-[#161826] rounded-3xl border border-white/5 overflow-hidden">
                 <table className="w-full text-left">
                    <thead className="bg-black/20 text-[9px] font-black text-gray-500 uppercase italic tracking-widest">
                       <tr>
                          <th className="p-4 pl-6">NAMA BAHAN</th>
                          <th className="p-4">JUMLAH PAKAI</th>
                          <th className="p-4">HARGA REF</th>
                          <th className="p-4">SUBTOTAL</th>
                          <th className="p-4 pr-6 text-right">AKSI</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                       {formData.items.map((item, idx) => {
                          const ing = ingredients.find((i) => i.id === item.ingredientId);
                          const subtotal = calculateItemCost(item);
                          return (
                             <tr key={idx} className="group hover:bg-white/[0.02]">
                                <td className="p-3 pl-6">
                                   <select 
                                     className="bg-transparent text-white font-bold text-[11px] uppercase outline-none w-full cursor-pointer"
                                     value={item.ingredientId}
                                     onChange={(e) => handleUpdateItem(idx, { ingredientId: e.target.value })}
                                   >
                                      <option value={item.ingredientId} disabled>{ing?.name || 'BAHAN TERHAPUS'}</option>
                                      {ingredients.sort((a, b) => a.name.localeCompare(b.name)).map((i) => (
                                         <option key={i.id} value={i.id} className="text-black">{i.name} ({i.unit})</option>
                                      ))}
                                   </select>
                                   <div className="text-[9px] text-gray-500 italic">{ing?.unit || '-'}</div>
                                </td>
                                <td className="p-3">
                                   <input 
                                    type="number"
                                    className="bg-black/20 border border-white/10 rounded-lg w-20 px-2 py-1 text-white font-bold text-[11px] outline-none focus:border-orange-500"
                                    value={item.amount}
                                    onChange={(e) => handleUpdateItem(idx, { amount: parseFloat(e.target.value) || 0 })}
                                   />
                                </td>
                                <td className="p-3 text-[10px] text-gray-400 font-mono">
                                   {ing ? `Rp ${Math.round(ing.pricePerUnit).toLocaleString()}` : '-'}
                                </td>
                                <td className="p-3 text-[11px] text-orange-500 font-black italic">
                                   Rp {Math.round(subtotal).toLocaleString()}
                                </td>
                                <td className="p-3 pr-6 text-right">
                                   <button onClick={() => handleRemoveItem(idx)} className="text-red-500/50 hover:text-red-500 transition-colors"><Trash2 size={14}/></button>
                                </td>
                             </tr>
                          );
                       })}
                       <tr className="bg-orange-500/5">
                          <td className="p-3 pl-6">
                             <div className="relative">
                               <select 
                                 className="w-full bg-[#161826] border border-orange-500/30 rounded-lg px-3 py-2 text-white font-bold text-[10px] uppercase outline-none appearance-none cursor-pointer"
                                 value={newIngId}
                                 onChange={(e) => setNewIngId(e.target.value)}
                               >
                                  <option value="">+ TAMBAH BAHAN...</option>
                                  {ingredients.sort((a, b) => a.name.localeCompare(b.name)).map((i) => (
                                     <option key={i.id} value={i.id} className="text-black">{i.name} ({i.unit})</option>
                                  ))}
                               </select>
                               <div className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-500 pointer-events-none"><ChevronDown size={10}/></div>
                             </div>
                          </td>
                          <td className="p-3">
                             <input 
                               type="number"
                               placeholder="JML"
                               className="w-20 bg-[#161826] border border-orange-500/30 rounded-lg px-3 py-2 text-white font-bold text-[10px] outline-none placeholder:text-gray-600"
                               value={newIngAmount}
                               onChange={(e) => setNewIngAmount(e.target.value)}
                             />
                          </td>
                          <td colSpan={3} className="p-3 pr-6 text-right">
                             <button 
                               onClick={handleAddItem}
                               disabled={!newIngId || !newIngAmount}
                               className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-black text-[10px] uppercase italic disabled:opacity-50 transition-colors"
                             >
                               TAMBAH
                             </button>
                          </td>
                       </tr>
                    </tbody>
                 </table>
              </div>
           </div>

           <div>
              <h5 className="text-[10px] text-gray-500 font-black uppercase italic tracking-widest mb-2">INSTRUKSI MEMASAK</h5>
              <textarea 
                className="w-full bg-[#161826] border border-white/10 rounded-2xl p-5 text-gray-300 text-sm leading-relaxed font-medium outline-none focus:border-orange-500/50 min-h-[150px]"
                value={formData.instructions}
                onChange={(e) => setFormData({...formData, instructions: e.target.value})}
                placeholder="Tulis langkah-langkah memasak..."
              />
           </div>
        </div>

        <div className="p-6 border-t border-white/5 bg-[#10121f] flex justify-end gap-3">
           <button onClick={onClose} className="px-6 py-4 rounded-xl font-black uppercase italic text-[11px] text-gray-400 hover:bg-white/5 transition-all">BATAL</button>
           <button onClick={() => onSave(formData)} className="px-8 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center gap-2"><Save size={16}/> SIMPAN PERUBAHAN</button>
        </div>
      </div>
    </div>
  );
};

export default EditRecipeModal;