import React, { useState, useMemo, useEffect } from 'react';
import { Calculator, ArrowRight, Save, AlertTriangle, CheckCircle2, Info, Check } from 'lucide-react';
import { Ingredient } from '../types';

interface Props {
    ingredients: Ingredient[];
    onUpdateIngredients: (updatedIngredients: Ingredient[]) => void;
    // New Props for Global State
    savedRatios: {[key:string]: number};
    savedMasters: {[key:string]: string};
    onSaveLogic: (ratios: {[key:string]: number}, masters: {[key:string]: string}) => void;
}

// Helper to normalize names for grouping
const normalizeName = (name: string) => name.toLowerCase().trim().replace(/\s+/g, ' ');

// Standard Conversion Rates (To Reference Unit)
const STANDARD_CONVERSIONS: {[key: string]: number} = {
    'kg-gr': 1000, 'kg-gram': 1000,
    'kg-hg': 10, 'kg-ons': 10,
    'kg-kwintal': 0.01,
    'kg-ton': 0.001,
    'gr-kg': 0.001, 'gram-kg': 0.001,
    'l-ml': 1000, 'liter-ml': 1000,
    'ml-l': 0.001,
    'lusin-pcs': 12, 'lusin-buah': 12, 'lusin-butir': 12,
    'kodi-pcs': 20,
    'rim-lembar': 500
};

const LogicPage: React.FC<Props> = ({ ingredients, onUpdateIngredients, savedRatios, savedMasters, onSaveLogic }) => {
    // Local state ONLY for editing session, initialized from props
    const [localRatios, setLocalRatios] = useState<{[key:string]: number}>(savedRatios || {});
    const [localMasters, setLocalMasters] = useState<{[key:string]: string}>(savedMasters || {});
    const [suggestionReasons, setSuggestionReasons] = useState<{[key:string]: string}>({});

    // 1. Group Ingredients by Name
    const groups = useMemo(() => {
        const g: {[key: string]: Ingredient[]} = {};
        ingredients.forEach(ing => {
            const key = normalizeName(ing.name);
            if (!g[key]) g[key] = [];
            g[key].push(ing);
        });
        return Object.entries(g).filter(([_, items]) => items.length > 0);
    }, [ingredients]);

    // 2. Initialize Logic Defaults & Smart Suggestions (Only for items without saved logic)
    useEffect(() => {
        const newRatios: {[key:string]: number} = {};
        const newMasters: {[key:string]: string} = {};
        const newReasons: {[key:string]: string} = {};

        groups.forEach(([key, items]) => {
            // Determine Master (Prioritize saved master, or 'kg'/'l', or highest price)
            let masterId = localMasters[key];
            
            if (!masterId) {
                let master = items.find(i => ['kg', 'l', 'liter', 'lusin'].includes(i.unit.toLowerCase()));
                if (!master) master = items.sort((a,b) => b.pricePerUnit - a.pricePerUnit)[0];
                masterId = master.id;
                newMasters[key] = masterId;
            }

            const currentMaster = items.find(i => i.id === masterId);

            if (currentMaster) {
                items.forEach(variant => {
                    if (variant.id === currentMaster.id) return;
                    
                    // Skip if ratio already exists in saved or local state
                    if (localRatios[variant.id] !== undefined) return;

                    // A. Check Standard Conversion
                    const convKey = `${currentMaster.unit.toLowerCase()}-${variant.unit.toLowerCase()}`;
                    
                    if (STANDARD_CONVERSIONS[convKey]) {
                        newRatios[variant.id] = STANDARD_CONVERSIONS[convKey];
                        newReasons[variant.id] = "Konversi Satuan Standar (Baku)";
                    } 
                    // B. Fallback: Infer Ratio from Price (Smart Suggestion)
                    else if (variant.pricePerUnit > 0) {
                        const impliedRatio = currentMaster.pricePerUnit / variant.pricePerUnit;
                        const rounded = Math.round(impliedRatio);
                        const diff = Math.abs(impliedRatio - rounded);
                        const finalRatio = diff < 0.1 ? rounded : parseFloat(impliedRatio.toFixed(2));
                        
                        newRatios[variant.id] = finalRatio;
                        newReasons[variant.id] = "Estimasi Otomatis dari Perbandingan Harga Saat Ini";
                    }
                });
            }
        });
        
        // Merge suggestions into local state
        setLocalRatios(prev => {
            const merged = { ...prev };
            Object.keys(newRatios).forEach(k => {
                if (merged[k] === undefined) merged[k] = newRatios[k];
            });
            return merged;
        });
        
        setLocalMasters(prev => ({ ...prev, ...newMasters }));
        setSuggestionReasons(prev => ({ ...newReasons, ...prev }));

    }, [groups.length, ingredients]); // Re-run if ingredients list changes drastically

    const handleRatioChange = (id: string, value: string) => {
        const val = parseFloat(value);
        setLocalRatios(prev => ({ ...prev, [id]: isNaN(val) ? 0 : val }));
        setSuggestionReasons(prev => {
            const next = {...prev};
            delete next[id];
            return next;
        });
    };

    const handleMasterChange = (groupKey: string, masterId: string) => {
        setLocalMasters(prev => ({ ...prev, [groupKey]: masterId }));
    };

    // Calculate Impacts & Group Status
    const calculateImpact = (groupKey: string, items: Ingredient[]) => {
        const masterId = localMasters[groupKey];
        const master = items.find(i => i.id === masterId);
        if (!master) return [];

        return items.filter(i => i.id !== masterId).map(variant => {
            const ratio = localRatios[variant.id];
            
            let projectedPrice = 0;
            if (ratio && ratio > 0) {
                projectedPrice = master.pricePerUnit / ratio;
            }

            const diff = Math.abs(projectedPrice - variant.pricePerUnit);
            // Sync tolerance < Rp 50 or < 1% difference
            const isSynced = diff < 50 || (variant.pricePerUnit > 0 && (diff / variant.pricePerUnit) < 0.01);
            const percentDiff = variant.pricePerUnit > 0 ? (diff / variant.pricePerUnit) * 100 : 100;

            return {
                variant,
                master,
                ratio,
                projectedPrice,
                percentDiff,
                isSynced,
                reason: suggestionReasons[variant.id]
            };
        });
    };

    const handleBatchSave = () => {
        // 1. Update Prices in DB
        const updates: Ingredient[] = [...ingredients];
        let priceUpdateCount = 0;

        groups.forEach(([key, items]) => {
            const impacts = calculateImpact(key, items);
            impacts.forEach(imp => {
                if (imp.ratio && imp.ratio > 0) {
                    const idx = updates.findIndex(i => i.id === imp.variant.id);
                    if (idx !== -1) {
                        if (Math.abs(updates[idx].pricePerUnit - imp.projectedPrice) > 1) {
                            updates[idx] = {
                                ...updates[idx],
                                pricePerUnit: imp.projectedPrice,
                                lastUpdated: new Date().toISOString()
                            };
                            priceUpdateCount++;
                        }
                    }
                }
            });
        });

        // 2. Save Logic to Global State
        onSaveLogic(localRatios, localMasters);

        // 3. Save Prices
        if (priceUpdateCount > 0) {
            onUpdateIngredients(updates);
        }
    };

    // Sort Groups: Pending/Anomaly first, Completed last
    const processedGroups = groups.map(([key, items]) => {
        const impacts = calculateImpact(key, items);
        const isFullySynced = items.length > 1 && impacts.every(i => i.ratio && i.isSynced);
        const needsAttention = items.length > 1 && !isFullySynced;
        
        return { key, items, impacts, isFullySynced, needsAttention };
    }).sort((a, b) => {
        if (a.needsAttention && !b.needsAttention) return -1;
        if (!a.needsAttention && b.needsAttention) return 1;
        return 0;
    });

    const pendingCount = processedGroups.filter(g => g.needsAttention).length;
    const syncedCount = processedGroups.filter(g => g.isFullySynced).length;
    
    // Count individual price updates needed
    let totalPriceUpdates = 0;
    processedGroups.forEach(g => {
        g.impacts.forEach(i => {
             if(i.ratio && !i.isSynced) totalPriceUpdates++;
        });
    });

    return (
        <div className="animate-in fade-in duration-500 pb-32 max-w-[1800px] mx-auto">
            {/* HEADER WITH BIG SAVE BUTTON */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div className="flex items-center gap-3">
                    <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                    <div>
                        <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">LOGIKA HARGA</h2>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">RUMUS & KONVERSI BAHAN</p>
                    </div>
                </div>

                {/* PROMINENT SAVE BUTTON TOP RIGHT */}
                <button 
                    onClick={handleBatchSave}
                    className="bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-2xl shadow-2xl font-black uppercase italic text-sm flex items-center gap-3 transition-all transform hover:scale-105 hover:shadow-green-500/20"
                >
                    <Save size={20}/>
                    <div className="text-left leading-tight">
                        <div>SIMPAN LOGIKA</div>
                        {totalPriceUpdates > 0 && (
                            <div className="text-[9px] font-medium opacity-90 normal-case">
                                + Update {totalPriceUpdates} Harga Bahan
                            </div>
                        )}
                    </div>
                </button>
            </div>

            {/* DASHBOARD STATS */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
                <div className="bg-gradient-to-br from-orange-500/20 to-red-500/10 border border-orange-500/20 p-5 rounded-3xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10"><AlertTriangle size={64}/></div>
                    <p className="text-[10px] font-black uppercase italic text-orange-500 tracking-widest mb-1">PERLU PERHATIAN</p>
                    <p className="text-4xl font-black text-white italic">{pendingCount} <span className="text-sm text-gray-400 font-bold not-italic">GRUP</span></p>
                    <p className="text-[9px] text-gray-400 mt-2">Harga belum sinkron dengan rumus</p>
                </div>
                <div className="bg-gradient-to-br from-green-500/20 to-blue-500/10 border border-green-500/20 p-5 rounded-3xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10"><CheckCircle2 size={64}/></div>
                    <p className="text-[10px] font-black uppercase italic text-green-500 tracking-widest mb-1">SUDAH SINKRON</p>
                    <p className="text-4xl font-black text-white italic">{syncedCount} <span className="text-sm text-gray-400 font-bold not-italic">GRUP</span></p>
                    <p className="text-[9px] text-gray-400 mt-2">Rumus valid dan harga sesuai</p>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {processedGroups.map(({ key: groupKey, items, impacts, isFullySynced }) => {
                    // Filter logic: Only show multi-item groups
                    if (items.length < 2) return null; 

                    const masterId = localMasters[groupKey] || items[0].id;
                    const master = items.find(i => i.id === masterId) || items[0];

                    return (
                        <div key={groupKey} className={`bg-[#0d0f1a] border rounded-3xl p-6 relative overflow-hidden transition-all duration-500 ${isFullySynced ? 'border-green-500/20 opacity-80 hover:opacity-100 order-last' : 'border-orange-500/40 shadow-[0_0_20px_rgba(249,115,22,0.05)]'}`}>
                            
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <div className="flex items-center gap-3 mb-1">
                                        <h3 className="text-xl font-black text-white italic uppercase">{groupKey.toUpperCase()}</h3>
                                        {isFullySynced ? (
                                            <span className="bg-green-500/10 text-green-500 px-2 py-1 rounded text-[9px] font-black uppercase flex items-center gap-1"><Check size={10}/> SELESAI</span>
                                        ) : (
                                            <span className="bg-orange-500/10 text-orange-500 px-2 py-1 rounded text-[9px] font-black uppercase flex items-center gap-1 animate-pulse"><AlertTriangle size={10}/> CEK HARGA</span>
                                        )}
                                    </div>
                                    <span className="text-gray-500 text-[10px] font-bold uppercase">{items.length} VARIAN ITEM</span>
                                </div>
                                
                                <div className="bg-[#161826] rounded-xl px-3 py-2 border border-white/5 flex flex-col w-48">
                                    <label className="text-[8px] text-gray-500 font-black uppercase italic mb-1">MASTER (ACUAN)</label>
                                    <select 
                                        className="bg-transparent text-white font-bold text-xs outline-none cursor-pointer"
                                        value={masterId}
                                        onChange={(e) => handleMasterChange(groupKey, e.target.value)}
                                    >
                                        {items.map(i => (
                                            <option key={i.id} value={i.id} className="bg-[#161826]">
                                                {i.unit.toUpperCase()} ({i.name})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {impacts.map((imp) => (
                                    <div key={imp.variant.id} className={`grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 rounded-2xl border transition-all ${imp.isSynced ? 'bg-[#161826]/30 border-white/5' : 'bg-[#161826] border-orange-500/20'}`}>
                                        
                                        {/* Formula Input */}
                                        <div className="col-span-1 md:col-span-5">
                                            <div className="flex items-center gap-3 bg-black/20 p-2 rounded-xl border border-white/5">
                                                <div className="text-[10px] font-bold text-gray-400 whitespace-nowrap px-2">
                                                    1 {master.unit.toUpperCase()} =
                                                </div>
                                                <input 
                                                    type="number" 
                                                    className={`w-full bg-transparent text-center font-black text-lg outline-none placeholder:text-gray-700 ${imp.ratio ? 'text-white' : 'text-orange-500'}`}
                                                    placeholder="?"
                                                    value={localRatios[imp.variant.id] || ''}
                                                    onChange={(e) => handleRatioChange(imp.variant.id, e.target.value)}
                                                />
                                                <div className="text-[10px] font-bold text-gray-400 whitespace-nowrap px-2 min-w-[40px] text-right">
                                                    {imp.variant.unit.toUpperCase()}
                                                </div>
                                            </div>
                                            {/* Reason / Auto-fill Info */}
                                            {imp.reason && (
                                                <div className="flex items-center gap-1 mt-1.5 ml-1 text-blue-400">
                                                    <Info size={10} />
                                                    <p className="text-[9px] font-bold italic">{imp.reason}</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Visual Arrow */}
                                        <div className="col-span-1 md:col-span-1 flex justify-center text-gray-600">
                                            <ArrowRight size={16}/>
                                        </div>

                                        {/* Result Analysis */}
                                        <div className="col-span-1 md:col-span-6 flex items-center justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="text-[9px] text-gray-500 font-bold uppercase mb-0.5">{imp.variant.name} ({imp.variant.unit})</div>
                                                <div className="text-[10px] text-gray-400">
                                                    Harga Saat Ini: <span className="text-white">Rp {Math.round(imp.variant.pricePerUnit).toLocaleString()}</span>
                                                </div>
                                            </div>

                                            <div className="text-right">
                                                {imp.ratio ? (
                                                    <>
                                                        <div className="text-[9px] text-gray-500 font-bold uppercase mb-0.5">HARGA WAJAR</div>
                                                        <div className={`text-lg font-black italic ${imp.isSynced ? 'text-green-500' : 'text-orange-500'}`}>
                                                            Rp {Math.round(imp.projectedPrice).toLocaleString()}
                                                        </div>
                                                        {!imp.isSynced && (
                                                            <div className="text-[9px] font-bold text-red-500 uppercase">
                                                                BEDA {Math.abs(imp.percentDiff).toFixed(1)}%
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <span className="text-[10px] font-bold text-gray-600 italic">MENUNGGU INPUT</span>
                                                )}
                                            </div>
                                        </div>

                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
                
                {processedGroups.every(g => g.items.length < 2) && (
                     <div className="col-span-full text-center py-20 bg-[#0d0f1a] rounded-3xl border border-white/5 border-dashed">
                        <Calculator size={48} className="mx-auto text-gray-700 mb-4"/>
                        <p className="text-gray-500 font-bold text-xs uppercase italic tracking-widest">TIDAK ADA GRUP BAHAN DENGAN NAMA SAMA</p>
                        <p className="text-gray-600 text-[10px] mt-2">Tambahkan bahan dengan nama yang sama tapi satuan berbeda untuk menggunakan fitur ini.</p>
                     </div>
                )}
            </div>
        </div>
    );
};

export default LogicPage;