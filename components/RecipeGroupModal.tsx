import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, FolderPlus, Search, CheckSquare, Square, CornerDownRight } from 'lucide-react';
import { Recipe } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  recipes: Recipe[];
  existingGroups: string[];
  initialGroup?: string; // If provided, we are in Edit mode
  defaultParent?: string; // If provided, pre-select this parent (Creation mode)
  onSave: (groupName: string, selectedRecipeIds: string[]) => void;
  onDelete?: (groupName: string) => void;
}

const RecipeGroupModal: React.FC<Props> = ({ 
  isOpen, onClose, recipes, existingGroups, initialGroup, defaultParent, onSave, onDelete 
}) => {
  const [groupName, setGroupName] = useState('');
  const [parentGroup, setParentGroup] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  // Extract unique base groups for the parent selector (avoiding duplicates)
  const availableParents = useMemo(() => {
      const bases = new Set<string>();
      existingGroups.forEach(g => {
          // If we are editing "Food/Lunch", we shouldn't allow "Food/Lunch" to be its own parent
          if (initialGroup && g.startsWith(initialGroup)) return;
          bases.add(g);
      });
      return Array.from(bases).sort();
  }, [existingGroups, initialGroup]);

  useEffect(() => {
    if (isOpen) {
      if (initialGroup) {
        // If editing "Food/Lunch", GroupName is "Lunch", Parent is "Food"
        const parts = initialGroup.split('/');
        const name = parts.pop() || '';
        const parent = parts.join('/');
        
        setGroupName(name);
        setParentGroup(parent);
        
        // Pre-select recipes that belong to this group
        const ids = recipes.filter(r => r.group === initialGroup).map(r => r.id);
        setSelectedIds(new Set(ids));
      } else {
        // Creation Mode
        setGroupName('');
        setParentGroup(defaultParent || '');
        setSelectedIds(new Set());
      }
      setSearch('');
    }
  }, [isOpen, initialGroup, defaultParent, recipes]);

  if (!isOpen) return null;

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleSave = () => {
    if (!groupName.trim()) return;
    
    // Construct full path: "Parent/Child" or just "Child"
    const finalGroupName = parentGroup ? `${parentGroup}/${groupName}` : groupName;
    
    onSave(finalGroupName, Array.from(selectedIds));
    onClose();
  };

  const filteredRecipes = recipes
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={onClose}></div>
      <div className="relative bg-[#161826] border border-white/10 w-full max-w-lg rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500">
                <FolderPlus size={20}/>
             </div>
             <div>
                 <h3 className="text-lg font-black text-white italic uppercase">
                    {initialGroup ? 'EDIT STRUKTUR GRUP' : 'BUAT GRUP BARU'}
                 </h3>
                 <p className="text-[10px] text-gray-500 font-bold uppercase">HIERARKI & KATEGORI</p>
             </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
            <X size={16}/>
          </button>
        </div>

        <div className="space-y-4 mb-4 bg-black/20 p-4 rounded-2xl border border-white/5">
            {/* PARENT SELECTOR */}
            <div>
                <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1.5 block">GRUP INDUK (OPSIONAL)</label>
                <div className="relative">
                    <select 
                        className="w-full bg-[#0d0f1a] border border-white/10 rounded-xl px-4 py-2.5 text-white font-bold text-xs uppercase outline-none appearance-none focus:border-blue-500/50"
                        value={parentGroup}
                        onChange={(e) => setParentGroup(e.target.value)}
                    >
                        <option value="">(TIDAK ADA / ROOT LEVEL)</option>
                        {availableParents.map(p => (
                            <option key={p} value={p}>{p.replace(/\//g, ' > ')}</option>
                        ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                        <CornerDownRight size={14}/>
                    </div>
                </div>
            </div>

            {/* NAME INPUT */}
            <div>
                <label className="text-[9px] text-gray-500 font-black uppercase italic mb-1.5 block">NAMA GRUP</label>
                <input 
                    type="text"
                    className="w-full bg-[#0d0f1a] border border-white/10 rounded-xl px-4 py-3 text-white font-bold text-sm outline-none focus:border-blue-500/50 placeholder:text-gray-700"
                    placeholder="Contoh: Ayam"
                    value={groupName}
                    onChange={e => setGroupName(e.target.value)}
                />
                {parentGroup && groupName && (
                    <div className="mt-2 text-[10px] text-blue-400 font-mono bg-blue-500/10 px-2 py-1 rounded inline-block">
                        Path: {parentGroup}/{groupName}
                    </div>
                )}
            </div>
        </div>
            
        <div className="relative mb-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
            <input 
                className="w-full bg-[#0d0f1a] border border-white/5 rounded-xl pl-9 pr-3 py-2 text-white font-bold text-xs outline-none focus:border-white/10"
                placeholder="Cari resep untuk ditambahkan..."
                value={search}
                onChange={e => setSearch(e.target.value)}
            />
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar bg-black/20 rounded-xl border border-white/5 p-2 space-y-1 mb-6">
            {filteredRecipes.length === 0 && (
                <div className="text-center py-8 text-gray-600 text-[10px] font-bold uppercase">
                    Tidak ada resep ditemukan
                </div>
            )}
            {filteredRecipes.map(recipe => {
                const isSelected = selectedIds.has(recipe.id);
                // Check if recipe is in another group (and not the one we are editing)
                const otherGroup = recipe.group && recipe.group !== initialGroup ? recipe.group : null;
                
                return (
                    <div 
                        key={recipe.id}
                        onClick={() => toggleSelection(recipe.id)}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all border ${isSelected ? 'bg-blue-500/10 border-blue-500/30' : 'bg-transparent border-transparent hover:bg-white/5'}`}
                    >
                        <div className={`text-white ${isSelected ? 'text-blue-500' : 'text-gray-600'}`}>
                            {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                        </div>
                        <div className="flex-1">
                            <div className={`text-xs font-bold uppercase ${isSelected ? 'text-white' : 'text-gray-400'}`}>{recipe.name}</div>
                            {otherGroup && (
                                <div className="text-[9px] text-orange-500 italic mt-0.5">
                                    Akan dipindah dari: {otherGroup}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>

        <div className="flex gap-3">
             {initialGroup && onDelete && (
                 <button 
                    onClick={() => { onDelete(initialGroup); onClose(); }}
                    className="px-4 py-3 bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 rounded-xl font-black uppercase italic text-[10px] transition-all"
                 >
                    HAPUS
                 </button>
             )}
             <button 
                onClick={handleSave}
                disabled={!groupName.trim()}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
             >
                <Save size={16}/> SIMPAN GRUP
             </button>
        </div>

      </div>
    </div>
  );
};

export default RecipeGroupModal;