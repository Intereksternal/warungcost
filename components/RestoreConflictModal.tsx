import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Database, Utensils, Calculator, AlertTriangle, ArrowDownToLine, Layers, CheckSquare, Square, ArrowRightLeft, Search } from 'lucide-react';
import { Ingredient, Recipe } from '../types';

interface Props {
  currentData: {
    ingredients: Ingredient[];
    recipes: Recipe[];
    logicRatios: {[key:string]: number};
  };
  backupData: any;
  onConfirm: (mergedData: any) => void;
  onCancel: () => void;
}

type ItemStatus = 'NEW' | 'EXISTING' | 'IDENTICAL' | 'CONFLICT';
type ResolveChoice = 'current' | 'backup';

interface ItemDecision {
    id: string;
    included: boolean;
    choice: ResolveChoice; // Only used if status is CONFLICT or IDENTICAL (default current)
    status: ItemStatus;
    name: string;
    
    // Data references for display
    currentVal?: any;
    backupVal?: any;
}

const RestoreConflictModal: React.FC<Props> = ({ currentData, backupData, onConfirm, onCancel }) => {
  const [activeTab, setActiveTab] = useState<'ingredients' | 'recipes' | 'logic'>('ingredients');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Unified Decision State
  const [ingDecisions, setIngDecisions] = useState<ItemDecision[]>([]);
  const [recDecisions, setRecDecisions] = useState<ItemDecision[]>([]);
  const [logicDecisions, setLogicDecisions] = useState<ItemDecision[]>([]);

  // --- INITIALIZATION & ANALYSIS ---

  useEffect(() => {
      // 1. Analyze Ingredients
      const iDecs: ItemDecision[] = [];
      const allIngIds = new Set([...currentData.ingredients.map(i=>i.id), ...(backupData.ingredients || []).map((i:any)=>i.id)]);
      
      allIngIds.forEach(id => {
          const curr = currentData.ingredients.find(i => i.id === id);
          const back = backupData.ingredients?.find((i:any) => i.id === id);
          
          let status: ItemStatus = 'EXISTING';
          if (curr && back) {
              // Compare Logic
              const isDiff = curr.pricePerUnit !== back.pricePerUnit || curr.name !== back.name || curr.unit !== back.unit;
              status = isDiff ? 'CONFLICT' : 'IDENTICAL';
          } else if (!curr && back) {
              status = 'NEW';
          }

          iDecs.push({
              id,
              included: true, // Default include everything
              choice: 'backup', // Default to backup for conflicts? Or Current? Let's do Current for safety, but UI can showdiff.
              status,
              name: curr?.name || back?.name || 'Unknown',
              currentVal: curr,
              backupVal: back
          });
      });
      // Sort: Conflicts first, then New, then Existing
      setIngDecisions(iDecs.sort((a,b) => (a.status === 'CONFLICT' ? -1 : 1)));

      // 2. Analyze Recipes
      const rDecs: ItemDecision[] = [];
      const allRecIds = new Set([...currentData.recipes.map(r=>r.id), ...(backupData.recipes || []).map((r:any)=>r.id)]);

      allRecIds.forEach(id => {
          const curr = currentData.recipes.find(r => r.id === id);
          const back = backupData.recipes?.find((r:any) => r.id === id);

          let status: ItemStatus = 'EXISTING';
          if (curr && back) {
              const isDiff = JSON.stringify(curr) !== JSON.stringify(back); // Deep compare
              status = isDiff ? 'CONFLICT' : 'IDENTICAL';
          } else if (!curr && back) {
              status = 'NEW';
          }

          rDecs.push({
              id,
              included: true,
              choice: 'backup',
              status,
              name: curr?.name || back?.name || 'Unknown',
              currentVal: curr,
              backupVal: back
          });
      });
      setRecDecisions(rDecs.sort((a,b) => (a.status === 'CONFLICT' ? -1 : 1)));

      // 3. Analyze Logic
      const lDecs: ItemDecision[] = [];
      const backupRatios = backupData.logicRatios || {};
      const allLogicIds = new Set([...Object.keys(currentData.logicRatios), ...Object.keys(backupRatios)]);

      allLogicIds.forEach(id => {
          const curr = currentData.logicRatios[id];
          const back = backupRatios[id];
          
          // Try to find name from ingredients list
          const ingName = currentData.ingredients.find(i => i.id === id)?.name || 
                          backupData.ingredients?.find((i:any) => i.id === id)?.name || id;

          let status: ItemStatus = 'EXISTING';
          if (curr !== undefined && back !== undefined) {
              status = curr !== back ? 'CONFLICT' : 'IDENTICAL';
          } else if (curr === undefined && back !== undefined) {
              status = 'NEW';
          }

          lDecs.push({
              id,
              included: true,
              choice: 'backup',
              status,
              name: ingName,
              currentVal: curr,
              backupVal: back
          });
      });
      setLogicDecisions(lDecs.sort((a,b) => (a.status === 'CONFLICT' ? -1 : 1)));

  }, []); // Run once on mount

  // --- ACTIONS ---

  const toggleInclude = (id: string, list: ItemDecision[], setter: any) => {
      setter(list.map(d => d.id === id ? { ...d, included: !d.included } : d));
  };

  const setChoice = (id: string, choice: ResolveChoice, list: ItemDecision[], setter: any) => {
      setter(list.map(d => d.id === id ? { ...d, choice } : d));
  };

  const handleBulkAction = (listType: 'ing' | 'rec' | 'logic', action: 'all' | 'none' | 'current' | 'backup') => {
      const target = listType === 'ing' ? ingDecisions : listType === 'rec' ? recDecisions : logicDecisions;
      const setter = listType === 'ing' ? setIngDecisions : listType === 'rec' ? setRecDecisions : setLogicDecisions;

      const updated = target.map(d => {
          if (action === 'all') return { ...d, included: true };
          if (action === 'none') return { ...d, included: false };
          if (action === 'current' && d.status === 'CONFLICT') return { ...d, choice: 'current' as ResolveChoice };
          if (action === 'backup' && d.status === 'CONFLICT') return { ...d, choice: 'backup' as ResolveChoice };
          return d;
      });
      setter(updated);
  };

  const handleProcessMerge = () => {
      // 1. Compile Ingredients
      const finalIngredients: Ingredient[] = [];
      ingDecisions.forEach(d => {
          if (!d.included) return; // Deleted/Excluded
          if (d.status === 'NEW') finalIngredients.push(d.backupVal);
          else if (d.status === 'EXISTING') finalIngredients.push(d.currentVal);
          else if (d.choice === 'backup') finalIngredients.push(d.backupVal);
          else finalIngredients.push(d.currentVal); // IDENTICAL or CONFLICT chosen Current
      });

      // 2. Compile Recipes
      const finalRecipes: Recipe[] = [];
      recDecisions.forEach(d => {
          if (!d.included) return;
          if (d.status === 'NEW') finalRecipes.push(d.backupVal);
          else if (d.status === 'EXISTING') finalRecipes.push(d.currentVal);
          else if (d.choice === 'backup') finalRecipes.push(d.backupVal);
          else finalRecipes.push(d.currentVal);
      });

      // 3. Compile Logic
      const finalLogic: {[key:string]: number} = {};
      logicDecisions.forEach(d => {
          if (!d.included) return;
          if (d.status === 'NEW') finalLogic[d.id] = d.backupVal;
          else if (d.status === 'EXISTING') finalLogic[d.id] = d.currentVal;
          else if (d.choice === 'backup') finalLogic[d.id] = d.backupVal;
          else finalLogic[d.id] = d.currentVal;
      });

      onConfirm({
          ingredients: finalIngredients,
          recipes: finalRecipes,
          logicRatios: finalLogic,
          rawBackup: backupData 
      });
  };

  // --- RENDERERS ---

  const renderStatusBadge = (status: ItemStatus) => {
      switch(status) {
          case 'NEW': return <span className="text-[9px] font-black bg-green-500/10 text-green-500 px-1.5 py-0.5 rounded border border-green-500/20">BARU (BACKUP)</span>;
          case 'EXISTING': return <span className="text-[9px] font-black bg-gray-500/10 text-gray-400 px-1.5 py-0.5 rounded border border-gray-500/20">LAMA (LOKAL)</span>;
          case 'IDENTICAL': return <span className="text-[9px] font-black bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">IDENTIK</span>;
          case 'CONFLICT': return <span className="text-[9px] font-black bg-orange-500/10 text-orange-500 px-1.5 py-0.5 rounded border border-orange-500/20 animate-pulse">KONFLIK</span>;
      }
  };

  const renderList = (
      items: ItemDecision[], 
      setter: any,
      renderDetail: (item: ItemDecision) => React.ReactNode
  ) => {
      const filtered = items.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase()));

      return (
          <div className="space-y-2">
              {filtered.map(item => (
                  <div key={item.id} className={`p-3 rounded-xl border transition-all ${item.included ? (item.status === 'CONFLICT' ? 'bg-[#161826] border-orange-500/30' : 'bg-[#161826] border-white/5') : 'bg-black/20 border-white/5 opacity-60'}`}>
                      {/* HEADER ROW */}
                      <div className="flex items-center gap-3 mb-2">
                          <button onClick={() => toggleInclude(item.id, items, setter)} className={`shrink-0 ${item.included ? 'text-green-500' : 'text-gray-600'}`}>
                              {item.included ? <CheckSquare size={18}/> : <Square size={18}/>}
                          </button>
                          <div className="flex-1 overflow-hidden">
                              <div className="flex items-center gap-2">
                                  <span className={`text-xs font-bold truncate ${item.included ? 'text-white' : 'text-gray-500 line-through'}`}>{item.name}</span>
                                  {renderStatusBadge(item.status)}
                              </div>
                              <div className="text-[9px] text-gray-600 font-mono truncate">{item.id}</div>
                          </div>
                      </div>

                      {/* DETAIL / CONFLICT RESOLVER */}
                      {item.included && item.status === 'CONFLICT' ? (
                          <div className="grid grid-cols-2 gap-2 mt-2">
                              {/* Left / Current */}
                              <div 
                                  onClick={() => setChoice(item.id, 'current', items, setter)}
                                  className={`p-2 rounded-lg border cursor-pointer relative ${item.choice === 'current' ? 'bg-blue-500/10 border-blue-500' : 'bg-black/20 border-white/5 hover:border-white/20'}`}
                              >
                                  <div className="text-[8px] font-black uppercase text-gray-500 mb-1">DATA LAMA (KIRI)</div>
                                  {renderDetail({...item, backupVal: null})} 
                                  {item.choice === 'current' && <div className="absolute top-2 right-2 text-blue-500"><Check size={14}/></div>}
                              </div>

                              {/* Right / Backup */}
                              <div 
                                  onClick={() => setChoice(item.id, 'backup', items, setter)}
                                  className={`p-2 rounded-lg border cursor-pointer relative ${item.choice === 'backup' ? 'bg-orange-500/10 border-orange-500' : 'bg-black/20 border-white/5 hover:border-white/20'}`}
                              >
                                  <div className="text-[8px] font-black uppercase text-gray-500 mb-1">DATA BARU (KANAN)</div>
                                  {renderDetail({...item, currentVal: null})}
                                  {item.choice === 'backup' && <div className="absolute top-2 right-2 text-orange-500"><Check size={14}/></div>}
                              </div>
                          </div>
                      ) : (
                          // Non-Conflict Display (Just show the one that exists)
                          item.included && (
                              <div className="pl-8 text-xs text-gray-400">
                                  {renderDetail(item)}
                              </div>
                          )
                      )}
                  </div>
              ))}
              {filtered.length === 0 && <div className="text-center text-gray-500 text-xs py-8 italic">Tidak ada item ditemukan.</div>}
          </div>
      );
  };

  const TabButton = ({ id, label, icon: Icon, count }: any) => (
      <button 
        onClick={() => setActiveTab(id)}
        className={`flex-1 py-3 px-4 flex items-center justify-center gap-2 border-b-2 transition-all ${activeTab === id ? 'border-orange-500 text-white bg-white/5' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
      >
          <Icon size={14} />
          <span className="text-[10px] font-black uppercase italic">{label}</span>
          <span className="bg-white/10 text-gray-400 px-1.5 py-0.5 rounded text-[9px] font-mono">{count}</span>
      </button>
  );

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm animate-in fade-in" onClick={onCancel}></div>
      <div className="relative bg-[#161826] border border-orange-500/30 w-full max-w-5xl h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95">
        
        {/* Header */}
        <div className="p-6 border-b border-white/10 bg-[#0d0f1a] flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
            <div>
                <h3 className="text-xl font-black text-white italic uppercase flex items-center gap-2">
                    <ArrowRightLeft size={20} className="text-orange-500"/> RESTORE MIX & MERGE
                </h3>
                <p className="text-gray-400 text-xs mt-1">
                    Pilih data yang ingin disimpan. Hapus centang untuk membuang data. Klik kartu untuk memilih versi konflik.
                </p>
            </div>
            <div className="flex gap-4 items-center w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
                    <input 
                        className="w-full bg-[#161826] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-bold outline-none focus:border-orange-500/50"
                        placeholder="Cari item..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <button onClick={onCancel} className="text-gray-500 hover:text-white"><X size={20}/></button>
            </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 bg-[#161826] shrink-0">
            <TabButton id="ingredients" label="BAHAN" icon={Database} count={ingDecisions.length} />
            <TabButton id="recipes" label="RESEP" icon={Utensils} count={recDecisions.length} />
            <TabButton id="logic" label="LOGIKA" icon={Calculator} count={logicDecisions.length} />
        </div>

        {/* Bulk Actions Bar */}
        <div className="bg-[#0d0f1a] border-b border-white/5 p-2 flex gap-2 overflow-x-auto">
            <button onClick={() => handleBulkAction(activeTab === 'ingredients' ? 'ing' : activeTab === 'recipes' ? 'rec' : 'logic', 'all')} className="text-[9px] bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded uppercase font-bold whitespace-nowrap">CENTANG SEMUA</button>
            <button onClick={() => handleBulkAction(activeTab === 'ingredients' ? 'ing' : activeTab === 'recipes' ? 'rec' : 'logic', 'none')} className="text-[9px] bg-white/5 hover:bg-white/10 text-gray-400 px-3 py-1.5 rounded uppercase font-bold whitespace-nowrap">HILANGKAN CENTANG</button>
            <div className="w-px bg-white/10 mx-1"></div>
            <button onClick={() => handleBulkAction(activeTab === 'ingredients' ? 'ing' : activeTab === 'recipes' ? 'rec' : 'logic', 'current')} className="text-[9px] bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 px-3 py-1.5 rounded uppercase font-bold whitespace-nowrap">PILIH SEMUA KIRI (LAMA)</button>
            <button onClick={() => handleBulkAction(activeTab === 'ingredients' ? 'ing' : activeTab === 'recipes' ? 'rec' : 'logic', 'backup')} className="text-[9px] bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 px-3 py-1.5 rounded uppercase font-bold whitespace-nowrap">PILIH SEMUA KANAN (BARU)</button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-[#0d0f1a]">
            
            {activeTab === 'ingredients' && renderList(ingDecisions, setIngDecisions, (item) => {
                const val = item.currentVal || item.backupVal;
                if(!val) return null;
                return (
                    <div className="font-mono text-[10px] text-gray-300">
                        {Math.round(val.pricePerUnit).toLocaleString()} / {val.unit}
                    </div>
                );
            })}

            {activeTab === 'recipes' && renderList(recDecisions, setRecDecisions, (item) => {
                const val = item.currentVal || item.backupVal;
                if(!val) return null;
                return (
                    <div className="flex justify-between items-center text-[10px]">
                        <span className="text-gray-300">Jual: Rp {val.sellingPrice.toLocaleString()}</span>
                        <span className="text-gray-500">{val.items?.length || 0} Bahan</span>
                    </div>
                );
            })}

            {activeTab === 'logic' && renderList(logicDecisions, setLogicDecisions, (item) => {
                const val = item.currentVal !== undefined ? item.currentVal : item.backupVal;
                return (
                    <div className="font-mono text-[10px] font-black text-gray-300">
                        RATIO: {val}
                    </div>
                );
            })}

        </div>

        {/* Footer */}
        <div className="p-6 border-t border-white/10 bg-[#0d0f1a] shrink-0 flex justify-between items-center">
            <div className="text-[10px] text-gray-500 italic">
                <span className="text-white font-bold">{ingDecisions.filter(d=>d.included).length + recDecisions.filter(d=>d.included).length}</span> Item akan disimpan.
            </div>
            <div className="flex gap-4">
                <button onClick={onCancel} className="px-6 py-3 rounded-xl font-black uppercase italic text-[11px] text-gray-400 hover:bg-white/5 transition-all">BATAL</button>
                <button 
                    onClick={handleProcessMerge}
                    className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center gap-2"
                >
                    <Check size={16}/> TERAPKAN (MIX)
                </button>
            </div>
        </div>

      </div>
    </div>
  );
};

export default RestoreConflictModal;