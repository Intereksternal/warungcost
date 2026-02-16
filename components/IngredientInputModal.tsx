import React, { useState, useEffect } from 'react';
import { Save, X, Package, Tag, DollarSign } from 'lucide-react';
import { Ingredient } from '../types';

interface Props {
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialData?: Ingredient;
  onSave: (data: { name: string; unit: string; price: number }) => void;
  onClose: () => void;
}

const IngredientInputModal: React.FC<Props> = ({ isOpen, mode, initialData, onSave, onClose }) => {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (isOpen) {
       if (mode === 'edit' && initialData) {
          setName(initialData.name);
          setUnit(initialData.unit);
          setPrice(initialData.pricePerUnit.toString());
       } else {
          setName('');
          setUnit('kg');
          setPrice('');
       }
    }
  }, [isOpen, mode, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !unit || !price) return;
    onSave({ name, unit, price: parseFloat(price) });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={onClose}></div>
      <div className="relative bg-[#161826] border border-white/10 w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        
        <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-black text-white italic uppercase">
                {mode === 'add' ? 'TAMBAH BAHAN BARU' : 'EDIT BAHAN'}
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
                <X size={16}/>
            </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1.5 flex items-center gap-1"><Tag size={10}/> NAMA BAHAN</label>
                <input 
                    autoFocus
                    type="text"
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white font-bold text-sm outline-none focus:border-orange-500/50"
                    placeholder="Contoh: Beras Premium"
                    value={name}
                    onChange={e => setName(e.target.value)}
                />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1.5 flex items-center gap-1"><Package size={10}/> SATUAN</label>
                    <input 
                        type="text"
                        className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white font-bold text-sm outline-none focus:border-orange-500/50"
                        placeholder="kg/ltr/pcs"
                        value={unit}
                        onChange={e => setUnit(e.target.value)}
                    />
                </div>
                <div>
                    <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1.5 flex items-center gap-1"><DollarSign size={10}/> HARGA / SATUAN</label>
                    <input 
                        type="number"
                        className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-orange-500 font-bold text-sm outline-none focus:border-orange-500/50"
                        placeholder="0"
                        value={price}
                        onChange={e => setPrice(e.target.value)}
                    />
                </div>
            </div>

            <div className="pt-4">
                <button 
                    type="submit"
                    disabled={!name || !price || !unit}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Save size={16}/> SIMPAN DATA
                </button>
            </div>
        </form>

      </div>
    </div>
  );
};

export default IngredientInputModal;