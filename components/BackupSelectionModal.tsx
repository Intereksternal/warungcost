import React, { useState } from 'react';
import { X, Database, Utensils, Calculator, Archive, History, HardDriveDownload, Layers, CheckSquare, Square, Search, Settings, FileJson, PieChart, ArrowRight, LayoutGrid, CheckCircle2 } from 'lucide-react';

interface Props {
  fullData: any; // Contains everything from App state
  onConfirm: (data: any) => void;
  onCancel: () => void;
}

const BackupSelectionModal: React.FC<Props> = ({ fullData, onConfirm, onCancel }) => {
    const [mode, setMode] = useState<'summary' | 'custom'>('summary');
    const [activeTab, setActiveTab] = useState<'ingredients' | 'recipes' | 'system'>('ingredients');
    const [searchTerm, setSearchTerm] = useState('');

    // Selections state (Set of IDs for items)
    // Initialize with ALL selected by default for Custom Mode
    const [selectedIngs, setSelectedIngs] = useState<Set<string>>(new Set(fullData.ingredients.map((i:any) => i.id)));
    const [selectedRecs, setSelectedRecs] = useState<Set<string>>(new Set(fullData.recipes.map((r:any) => r.id)));
    
    // System selections
    const [includeLogic, setIncludeLogic] = useState(true);
    const [includeGroups, setIncludeGroups] = useState(true);
    const [includeHistory, setIncludeHistory] = useState(true);
    const [includeSlots, setIncludeSlots] = useState(true);
    const [includeSim, setIncludeSim] = useState(true);

    // Helpers
    const toggleIng = (id: string) => {
        const next = new Set(selectedIngs);
        if(next.has(id)) next.delete(id); else next.add(id);
        setSelectedIngs(next);
    };
    
    const toggleRec = (id: string) => {
        const next = new Set(selectedRecs);
        if(next.has(id)) next.delete(id); else next.add(id);
        setSelectedRecs(next);
    };

    const toggleAllIngs = (select: boolean) => {
        if (select) setSelectedIngs(new Set(fullData.ingredients.map((i:any) => i.id)));
        else setSelectedIngs(new Set());
    };

    const toggleAllRecs = (select: boolean) => {
        if (select) setSelectedRecs(new Set(fullData.recipes.map((r:any) => r.id)));
        else setSelectedRecs(new Set());
    };

    const handleGenerate = (type: 'all' | 'data_only' | 'custom') => {
        const exportData: any = {
            version: 'v19',
            timestamp: new Date().toISOString(),
        };

        // Determine inclusions based on Type
        let doIngs = true, doRecs = true, doLogic = true, doGroups = true, doHistory = true, doSlots = true, doSim = true;
        
        if (type === 'data_only') {
            doHistory = false;
            doSlots = false;
            doSim = false;
        }

        // For Custom, use state
        if (type === 'custom') {
            // Lists are filtered by Set
            exportData.ingredients = fullData.ingredients.filter((i:any) => selectedIngs.has(i.id));
            exportData.recipes = fullData.recipes.filter((r:any) => selectedRecs.has(r.id));
            
            // Booleans from state
            doLogic = includeLogic;
            doGroups = includeGroups;
            doHistory = includeHistory;
            doSlots = includeSlots;
            doSim = includeSim;
        } else {
            // For All/DataOnly, include ALL list items
            exportData.ingredients = fullData.ingredients;
            exportData.recipes = fullData.recipes;
        }

        // Logic
        if (doLogic) {
            exportData.logicRatios = fullData.logicRatios;
            exportData.logicMasters = fullData.logicMasters;
        } else {
            exportData.logicRatios = {};
            exportData.logicMasters = {};
        }

        // Groups
        if (doGroups) exportData.customGroups = fullData.customGroups;
        
        // History
        if (doHistory) exportData.historyPoints = fullData.historyPoints;
        
        // Slots
        if (doSlots) {
            exportData.ingredientSlots = fullData.ingredientSlots;
            exportData.recipeSlots = fullData.recipeSlots;
            exportData.simulationSlots = fullData.simulationSlots;
            exportData.slotIds = fullData.slotIds;
            exportData.recipeSlotIds = fullData.recipeSlotIds;
            exportData.simulationSlotIds = fullData.simulationSlotIds;
        }

        // Simulation State
        if (doSim) {
            exportData.simulationState = fullData.simulationState;
        }
        
        exportData.profiles = fullData.profiles;

        onConfirm(exportData);
    };

    // Filtered Lists for Rendering
    const visibleIngs = fullData.ingredients.filter((i:any) => i.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const visibleRecs = fullData.recipes.filter((r:any) => r.name.toLowerCase().includes(searchTerm.toLowerCase()));

    // Stats for Summary
    const stats = {
        ingredients: fullData.ingredients.length,
        recipes: fullData.recipes.length,
        logic: Object.keys(fullData.logicRatios || {}).length,
        history: fullData.historyPoints?.length || 0,
        slots: Object.keys(fullData.ingredientSlots || {}).length + Object.keys(fullData.recipeSlots || {}).length + Object.keys(fullData.simulationSlots || {}).length
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm animate-in fade-in" onClick={onCancel}></div>
            <div className={`relative bg-[#161826] border border-green-500/30 w-full rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 transition-all ${mode === 'summary' ? 'max-w-lg p-6' : 'max-w-4xl h-[85vh]'}`}>
                
                {mode === 'summary' ? (
                    // --- SUMMARY MODE (RESTORE-LIKE UI) ---
                    <>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-xl font-black text-white italic uppercase flex items-center gap-2"><HardDriveDownload size={24} className="text-green-500"/> BACKUP DATA</h3>
                                <p className="text-gray-400 text-xs mt-1">Simpan data aplikasi ke file lokal.</p>
                            </div>
                            <button onClick={onCancel} className="text-gray-500 hover:text-white"><X size={20}/></button>
                        </div>

                        {/* STATS GRID */}
                        <div className="grid grid-cols-2 gap-3 mb-6">
                            <div className="bg-black/30 rounded-xl p-3 border border-white/5">
                                <div className="flex items-center gap-2 text-[10px] font-black uppercase italic text-gray-500 mb-2">
                                    <Database size={12}/> DATA BAHAN
                                </div>
                                <div className="flex justify-between items-end">
                                    <span className="text-green-500 font-bold text-xs">TOTAL ITEM</span>
                                    <span className="text-white font-black text-xl">{stats.ingredients}</span>
                                </div>
                            </div>

                            <div className="bg-black/30 rounded-xl p-3 border border-white/5">
                                <div className="flex items-center gap-2 text-[10px] font-black uppercase italic text-gray-500 mb-2">
                                    <Utensils size={12}/> DATA RESEP
                                </div>
                                <div className="flex justify-between items-end">
                                    <span className="text-green-500 font-bold text-xs">TOTAL ITEM</span>
                                    <span className="text-white font-black text-xl">{stats.recipes}</span>
                                </div>
                            </div>

                            <div className="bg-black/30 rounded-xl p-3 border border-white/5 col-span-2 flex justify-between items-center">
                                <div className="flex gap-4">
                                    <div className="text-center">
                                        <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><Calculator size={10}/> LOGIKA</p>
                                        <p className="text-white font-black">{stats.logic}</p>
                                    </div>
                                    <div className="w-px bg-white/10 h-8"></div>
                                    <div className="text-center">
                                        <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><History size={10}/> HISTORI</p>
                                        <p className="text-white font-black">{stats.history}</p>
                                    </div>
                                    <div className="w-px bg-white/10 h-8"></div>
                                    <div className="text-center">
                                        <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><Archive size={10}/> SLOT</p>
                                        <p className="text-white font-black">{stats.slots}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="space-y-3">
                            <button 
                                onClick={() => handleGenerate('all')}
                                className="w-full bg-[#161826] hover:bg-green-600/20 border border-white/10 hover:border-green-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                            >
                                <div className="bg-green-500/10 p-2 rounded-full text-green-500"><CheckCircle2 size={18}/></div>
                                <div>
                                    <div className="font-black text-white text-xs uppercase italic">BACKUP SEMUA (FULL)</div>
                                    <p className="text-[9px] text-gray-500">Simpan semua data, histori, slot, dan pengaturan.</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => handleGenerate('data_only')}
                                className="w-full bg-[#161826] hover:bg-orange-600/20 border border-white/10 hover:border-orange-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                            >
                                <div className="bg-orange-500/10 p-2 rounded-full text-orange-500"><Database size={18}/></div>
                                <div>
                                    <div className="font-black text-white text-xs uppercase italic">HANYA MASTER DATA</div>
                                    <p className="text-[9px] text-gray-500">Hanya Bahan, Resep, dan Logika. <span className="text-orange-500">Tanpa Histori/Slot.</span></p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setMode('custom')}
                                className="w-full bg-[#161826] hover:bg-blue-600/20 border border-white/10 hover:border-blue-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                            >
                                <div className="bg-blue-500/10 p-2 rounded-full text-blue-500"><LayoutGrid size={18}/></div>
                                <div>
                                    <div className="font-black text-white text-xs uppercase italic">PILIH MANUAL (CUSTOM)</div>
                                    <p className="text-[9px] text-gray-500">Pilih item bahan/resep tertentu secara detail.</p>
                                </div>
                            </button>
                        </div>
                    </>
                ) : (
                    // --- CUSTOM MODE (EXISTING TABBED INTERFACE) ---
                    <>
                        <div className="p-6 border-b border-white/10 bg-[#0d0f1a] flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="text-xl font-black text-white italic uppercase flex items-center gap-2">
                                    <Settings size={20} className="text-blue-500"/> CUSTOM SELECTION
                                </h3>
                                <p className="text-gray-400 text-xs mt-1">Centang data yang ingin disertakan dalam backup.</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => setMode('summary')} className="text-xs font-bold text-gray-500 hover:text-white px-3 py-1 bg-white/5 rounded-lg transition-colors">
                                    KEMBALI
                                </button>
                                <button onClick={onCancel} className="text-gray-500 hover:text-white"><X size={20}/></button>
                            </div>
                        </div>

                        {/* Custom Mode Tabs */}
                        <div className="flex border-b border-white/10 bg-[#161826] shrink-0">
                            {[
                                { id: 'ingredients', label: 'BAHAN', icon: Database, count: selectedIngs.size },
                                { id: 'recipes', label: 'RESEP', icon: Utensils, count: selectedRecs.size },
                                { id: 'system', label: 'SYSTEM', icon: Settings, count: null }
                            ].map((tab: any) => (
                                <button 
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id as any)}
                                    className={`flex-1 py-3 px-4 flex items-center justify-center gap-2 border-b-2 transition-all ${activeTab === tab.id ? 'border-orange-500 text-white bg-white/5' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                                >
                                    <tab.icon size={14} />
                                    <span className="text-[10px] font-black uppercase italic">{tab.label}</span>
                                    {tab.count !== null && <span className="bg-white/10 text-gray-400 px-1.5 py-0.5 rounded text-[9px] font-mono">{tab.count}</span>}
                                </button>
                            ))}
                        </div>

                        {/* Search Bar for lists */}
                        {activeTab !== 'system' && (
                            <div className="p-4 border-b border-white/5 bg-[#0d0f1a] flex gap-2">
                                <div className="relative flex-1">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
                                    <input 
                                        className="w-full bg-[#161826] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-bold outline-none focus:border-orange-500/50"
                                        placeholder={`Cari ${activeTab}...`}
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => activeTab === 'ingredients' ? toggleAllIngs(true) : toggleAllRecs(true)} className="bg-white/5 hover:bg-white/10 text-gray-400 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase">ALL</button>
                                    <button onClick={() => activeTab === 'ingredients' ? toggleAllIngs(false) : toggleAllRecs(false)} className="bg-white/5 hover:bg-white/10 text-gray-400 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase">NONE</button>
                                </div>
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-[#0d0f1a]">
                            {activeTab === 'ingredients' && (
                                <div className="space-y-1">
                                    {visibleIngs.map((i:any) => (
                                        <div key={i.id} onClick={() => toggleIng(i.id)} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selectedIngs.has(i.id) ? 'bg-[#161826] border-green-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                            <div className={selectedIngs.has(i.id) ? 'text-green-500' : 'text-gray-600'}>
                                                {selectedIngs.has(i.id) ? <CheckSquare size={16}/> : <Square size={16}/>}
                                            </div>
                                            <div className="flex-1">
                                                <div className="text-xs font-bold text-white uppercase">{i.name}</div>
                                                <div className="text-[9px] text-gray-500">{i.unit} - Rp {i.pricePerUnit.toLocaleString()}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {activeTab === 'recipes' && (
                                <div className="space-y-1">
                                    {visibleRecs.map((r:any) => (
                                        <div key={r.id} onClick={() => toggleRec(r.id)} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selectedRecs.has(r.id) ? 'bg-[#161826] border-green-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                            <div className={selectedRecs.has(r.id) ? 'text-green-500' : 'text-gray-600'}>
                                                {selectedRecs.has(r.id) ? <CheckSquare size={16}/> : <Square size={16}/>}
                                            </div>
                                            <div className="flex-1">
                                                <div className="text-xs font-bold text-white uppercase">{r.name}</div>
                                                <div className="text-[9px] text-gray-500">{r.items.length} Bahan - Jual: Rp {r.sellingPrice.toLocaleString()}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {activeTab === 'system' && (
                                <div className="space-y-4">
                                    <div onClick={() => setIncludeLogic(!includeLogic)} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${includeLogic ? 'bg-[#161826] border-blue-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${includeLogic ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-800 text-gray-600'}`}>
                                            <Calculator size={20}/>
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-black text-white uppercase italic">LOGIKA HARGA & RUMUS</h4>
                                            <p className="text-[10px] text-gray-500">Konversi satuan otomatis (Kg ke Gr, dll) dan master harga.</p>
                                        </div>
                                        {includeLogic ? <CheckSquare size={20} className="text-blue-500"/> : <Square size={20} className="text-gray-600"/>}
                                    </div>

                                    <div onClick={() => setIncludeGroups(!includeGroups)} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${includeGroups ? 'bg-[#161826] border-blue-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${includeGroups ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-800 text-gray-600'}`}>
                                            <Layers size={20}/>
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-black text-white uppercase italic">GRUP & KATEGORI</h4>
                                            <p className="text-[10px] text-gray-500">Folder dan struktur kategori untuk resep.</p>
                                        </div>
                                        {includeGroups ? <CheckSquare size={20} className="text-blue-500"/> : <Square size={20} className="text-gray-600"/>}
                                    </div>

                                    <div onClick={() => setIncludeHistory(!includeHistory)} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${includeHistory ? 'bg-[#161826] border-blue-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${includeHistory ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-800 text-gray-600'}`}>
                                            <History size={20}/>
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-black text-white uppercase italic">DATA HISTORI</h4>
                                            <p className="text-[10px] text-gray-500">Poin-poin histori harga untuk grafik analisis.</p>
                                        </div>
                                        {includeHistory ? <CheckSquare size={20} className="text-blue-500"/> : <Square size={20} className="text-gray-600"/>}
                                    </div>

                                    <div onClick={() => setIncludeSlots(!includeSlots)} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${includeSlots ? 'bg-[#161826] border-blue-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${includeSlots ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-800 text-gray-600'}`}>
                                            <Archive size={20}/>
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-black text-white uppercase italic">SLOT PENYIMPANAN</h4>
                                            <p className="text-[10px] text-gray-500">Semua slot (1-5) untuk Bahan, Resep, dan Simulasi.</p>
                                        </div>
                                        {includeSlots ? <CheckSquare size={20} className="text-blue-500"/> : <Square size={20} className="text-gray-600"/>}
                                    </div>

                                    <div onClick={() => setIncludeSim(!includeSim)} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${includeSim ? 'bg-[#161826] border-blue-500/30' : 'bg-transparent border-white/5 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${includeSim ? 'bg-blue-500/20 text-blue-500' : 'bg-gray-800 text-gray-600'}`}>
                                            <PieChart size={20}/>
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-black text-white uppercase italic">STATE SIMULASI</h4>
                                            <p className="text-[10px] text-gray-500">Rencana menu dan harga simulasi yang sedang aktif di kalkulator.</p>
                                        </div>
                                        {includeSim ? <CheckSquare size={20} className="text-blue-500"/> : <Square size={20} className="text-gray-600"/>}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer for Custom Mode */}
                        <div className="p-6 border-t border-white/10 bg-[#0d0f1a] shrink-0 flex justify-between items-center">
                            <div className="text-[10px] text-gray-500 italic">
                                <span className="text-white font-bold">{selectedIngs.size + selectedRecs.size}</span> Data Items Selected
                            </div>
                            <button 
                                onClick={() => handleGenerate('custom')}
                                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center gap-2"
                            >
                                <HardDriveDownload size={16}/> DOWNLOAD CUSTOM
                            </button>
                        </div>
                    </>
                )}

            </div>
        </div>
    );
};

export default BackupSelectionModal;