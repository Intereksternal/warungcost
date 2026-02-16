import React, { useState, useMemo } from 'react';
import { Ingredient, Recipe, RecipeSlot, IngredientSlot, HistoryPoint } from '../types';
import { TrendingUp, TrendingDown, Calendar, Filter, Plus, Trash2, ChevronDown, Wand2 } from 'lucide-react';

interface Props {
    recipes: Recipe[];
    recipeSlots: {[key: number]: RecipeSlot};
    ingredientSlots: {[key: number]: IngredientSlot};
    currentIngredients: Ingredient[];
    historyPoints: HistoryPoint[];
    setHistoryPoints: (points: HistoryPoint[]) => void;
    notify: (msg: string) => void;
}

const HistoryPage: React.FC<Props> = ({ 
    recipes, recipeSlots, ingredientSlots, currentIngredients, 
    historyPoints, setHistoryPoints, notify
}) => {
    const [graphMode, setGraphMode] = useState<'laba' | 'modal'>('laba');
    const [selectedRecipeId, setSelectedRecipeId] = useState<string>('ALL');

    // Helper to get Data based on source selection
    const getRecipes = (source: string) => {
        if (source === 'current') return recipes;
        const slot = recipeSlots[parseInt(source)];
        return slot ? (Array.isArray(slot) ? slot : slot.data) : [];
    };

    const getIngredients = (source: string) => {
        if (source === 'current') return currentIngredients;
        const slot = ingredientSlots[parseInt(source)];
        return slot ? (Array.isArray(slot) ? slot : slot.data) : [];
    };

    const getDate = (rSource: string, iSource: string) => {
        let date = new Date().toISOString();
        if (iSource !== 'current') {
            const slot = ingredientSlots[parseInt(iSource)];
            if (slot && !Array.isArray(slot)) date = slot.date; 
        } else if (rSource !== 'current') {
            const slot = recipeSlots[parseInt(rSource)];
            if (slot && !Array.isArray(slot)) date = slot.date;
        }
        return date;
    };

    const handleAddPoint = () => {
        setHistoryPoints([...historyPoints, {
            id: crypto.randomUUID(),
            recipeSource: 'current',
            ingredientSource: 'current'
        }]);
    };

    const handleAutoFill = () => {
        const newPoints: HistoryPoint[] = [];
        
        // Find max slot index from both maps
        const rKeys = Object.keys(recipeSlots).map(Number);
        const iKeys = Object.keys(ingredientSlots).map(Number);
        const maxSlot = Math.max(...rKeys, ...iKeys, 0);

        if (maxSlot === 0) {
            notify("Belum ada slot tersimpan untuk di-generate otomatis.");
            return;
        }

        for (let i = 1; i <= maxSlot; i++) {
            const hasR = recipeSlots[i];
            const hasI = ingredientSlots[i];
            
            if (hasR || hasI) {
                newPoints.push({
                    id: crypto.randomUUID(),
                    recipeSource: hasR ? i.toString() : 'current',
                    ingredientSource: hasI ? i.toString() : 'current'
                });
            }
        }
        
        // Always append Current at the end if not empty
        newPoints.push({
             id: crypto.randomUUID(),
             recipeSource: 'current',
             ingredientSource: 'current'
        });

        setHistoryPoints(newPoints);
        notify(`Berhasil generate ${newPoints.length} titik histori dari slot.`);
    };

    const handleRemovePoint = (index: number) => {
        const newPoints = [...historyPoints];
        newPoints.splice(index, 1);
        setHistoryPoints(newPoints);
    };

    const handleUpdatePoint = (index: number, field: keyof HistoryPoint, value: string) => {
        const newPoints = [...historyPoints];
        newPoints[index] = { ...newPoints[index], [field]: value };
        setHistoryPoints(newPoints);
    };

    // 1. Construct Timeline Data from Manual Points
    const timelineData = useMemo(() => {
        if (!historyPoints || historyPoints.length === 0) return [];

        return historyPoints.map((point, idx) => {
            const pointRecipes = getRecipes(point.recipeSource);
            const pointIngredients = getIngredients(point.ingredientSource);
            const date = getDate(point.recipeSource, point.ingredientSource);

            const metrics = pointRecipes.map(r => {
                let cost = 0;
                r.items.forEach(item => {
                    const ing = pointIngredients.find((i: Ingredient) => i.id === item.ingredientId);
                    if(ing) cost += ing.pricePerUnit * item.amount;
                });
                const hpp = r.basePortion > 0 ? cost / r.basePortion : 0;
                const profit = r.sellingPrice - hpp;
                return { id: r.id, name: r.name, hpp, profit };
            });

            const totalProfit = metrics.reduce((acc, m) => acc + m.profit, 0);
            const totalModal = metrics.reduce((acc, m) => acc + m.hpp, 0);

            return {
                id: point.id,
                label: `TAHAP ${idx + 1}`,
                date,
                totalProfit,
                totalModal,
                recipes: metrics
            };
        });
    }, [historyPoints, recipeSlots, ingredientSlots, recipes, currentIngredients]);

    // 2. Prepare SVG Graph Data
    const graphData = useMemo(() => {
        if (timelineData.length < 2) return null;

        const points = timelineData.map((t, idx) => {
            let val = 0;
            if (selectedRecipeId === 'ALL') {
                val = graphMode === 'laba' ? t.totalProfit : t.totalModal;
            } else {
                const targetRecipe = recipes.find(r => r.id === selectedRecipeId);
                const r = t.recipes.find(x => x.id === selectedRecipeId) || t.recipes.find(x => x.name === targetRecipe?.name);
                val = r ? (graphMode === 'laba' ? r.profit : r.hpp) : 0;
            }
            return { x: idx, y: val, date: t.date, label: t.label };
        });

        const minVal = Math.min(...points.map(p => p.y)) * 0.9;
        const maxVal = Math.max(...points.map(p => p.y)) * 1.1;
        const range = maxVal - minVal || 1;

        // SVG Dimensions
        const width = 800;
        const height = 300;
        const padding = 40;

        const pathD = points.map((p, i) => {
            const px = padding + (i / (points.length - 1)) * (width - padding * 2);
            const py = height - padding - ((p.y - minVal) / range) * (height - padding * 2);
            return `${i === 0 ? 'M' : 'L'} ${px} ${py}`;
        }).join(' ');

        return { points, minVal, maxVal, width, height, padding, pathD };

    }, [timelineData, graphMode, selectedRecipeId]);


    return (
        <div className="animate-in fade-in duration-500 max-w-[1800px] mx-auto pb-20">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div className="flex items-center gap-3">
                    <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                    <div>
                        <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">HISTORI HARGA</h2>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">ANALISIS TREN & FLUKTUASI</p>
                    </div>
                </div>

                <div className="flex bg-[#161826] p-1 rounded-xl border border-white/5">
                    <button 
                        onClick={() => setGraphMode('laba')}
                        className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase italic transition-all ${graphMode === 'laba' ? 'bg-green-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}
                    >
                        GRAFIK LABA
                    </button>
                    <button 
                        onClick={() => setGraphMode('modal')}
                        className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase italic transition-all ${graphMode === 'modal' ? 'bg-red-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}
                    >
                        GRAFIK MODAL
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
                
                {/* LEFT SIDEBAR: CONFIGURATION PANEL */}
                <div className="lg:col-span-1 bg-[#0d0f1a] rounded-3xl border border-white/10 p-5 shadow-xl flex flex-col gap-4 sticky top-24">
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                         <h3 className="text-xs font-black text-white italic uppercase">DATA POINTS</h3>
                         <div className="flex gap-1">
                             <button onClick={handleAutoFill} className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1.5 rounded-lg font-black uppercase text-[9px] flex items-center gap-1 transition-all" title="Otomatis isi berdasarkan slot urut">
                                <Wand2 size={10}/> AUTO FILL
                             </button>
                             <button onClick={handleAddPoint} className="bg-orange-500 hover:bg-orange-600 text-white px-2 py-1.5 rounded-lg font-black uppercase text-[9px] flex items-center gap-1 transition-all">
                                <Plus size={10}/>
                             </button>
                         </div>
                     </div>
                     
                     <div className="flex flex-col gap-3 max-h-[600px] overflow-y-auto custom-scrollbar pr-1">
                         {historyPoints.length === 0 && (
                             <div className="text-center py-4 text-gray-600 text-[10px] italic">
                                 Belum ada data history. Klik (+) atau AUTO FILL.
                             </div>
                         )}
                         {historyPoints.map((point, idx) => (
                             <div key={point.id} className="bg-[#161826] p-3 rounded-xl border border-white/5 hover:border-orange-500/30 transition-all group">
                                 <div className="flex justify-between items-center mb-2">
                                     <div className="flex items-center gap-2">
                                         <div className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center text-[9px] font-black text-gray-400 border border-white/5">
                                             {idx + 1}
                                         </div>
                                         <span className="text-[9px] font-bold text-gray-500 uppercase">TAHAP {idx+1}</span>
                                     </div>
                                     <button onClick={() => handleRemovePoint(idx)} className="text-gray-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                                         <Trash2 size={12}/>
                                     </button>
                                 </div>
                                 
                                 <div className="space-y-2">
                                     <div className="relative">
                                         <label className="text-[7px] text-gray-500 font-black uppercase absolute -top-1.5 left-2 bg-[#161826] px-1">RESEP</label>
                                         <div className="relative">
                                            <select 
                                                className="w-full bg-black/20 border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[9px] uppercase outline-none appearance-none cursor-pointer hover:bg-black/40 transition-colors"
                                                value={point.recipeSource}
                                                onChange={(e) => handleUpdatePoint(idx, 'recipeSource', e.target.value)}
                                            >
                                                <option value="current">RESEP SEKARANG</option>
                                                {[1, 2, 3, 4, 5].map(i => {
                                                    const slot = recipeSlots[i];
                                                    return <option key={i} value={i.toString()}>SLOT {i} {slot ? `(${new Date(slot.date).toLocaleDateString()})` : '(KOSONG)'}</option>;
                                                })}
                                            </select>
                                            <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"/>
                                         </div>
                                     </div>

                                     <div className="relative">
                                         <label className="text-[7px] text-gray-500 font-black uppercase absolute -top-1.5 left-2 bg-[#161826] px-1">HARGA</label>
                                         <div className="relative">
                                            <select 
                                                className="w-full bg-black/20 border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[9px] uppercase outline-none appearance-none cursor-pointer hover:bg-black/40 transition-colors"
                                                value={point.ingredientSource}
                                                onChange={(e) => handleUpdatePoint(idx, 'ingredientSource', e.target.value)}
                                            >
                                                <option value="current">HARGA SEKARANG</option>
                                                {[1, 2, 3, 4, 5].map(i => {
                                                    const slot = ingredientSlots[i];
                                                    const hasData = !!slot;
                                                    const isNewFormat = hasData && !Array.isArray(slot);
                                                    return <option key={i} value={i.toString()}>SLOT {i} {hasData ? `(${isNewFormat ? new Date(slot.date).toLocaleDateString() : 'Old'})` : '(KOSONG)'}</option>;
                                                })}
                                            </select>
                                            <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"/>
                                         </div>
                                     </div>
                                 </div>
                             </div>
                         ))}
                     </div>
                </div>

                {/* RIGHT AREA: FILTER & CHART */}
                <div className="lg:col-span-3 flex flex-col gap-6">
                    {/* FILTER BAR */}
                    <div className="bg-[#0d0f1a] rounded-2xl border border-white/10 p-4 flex flex-col md:flex-row gap-4 items-center">
                         <div className="flex items-center gap-2 text-gray-500">
                             <Filter size={16}/>
                             <span className="text-[10px] font-black uppercase italic">FILTER RESEP:</span>
                         </div>
                         <div className="flex-1 w-full overflow-x-auto custom-scrollbar pb-2">
                             <div className="flex gap-2">
                                 <button 
                                    onClick={() => setSelectedRecipeId('ALL')}
                                    className={`px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase italic whitespace-nowrap transition-all ${selectedRecipeId === 'ALL' ? 'bg-orange-500 text-white border-orange-500' : 'bg-[#161826] text-gray-500 border-white/10'}`}
                                 >
                                    SEMUA RESEP (TOTAL)
                                 </button>
                                 {recipes.map(r => (
                                     <button 
                                        key={r.id}
                                        onClick={() => setSelectedRecipeId(r.id)}
                                        className={`px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase italic whitespace-nowrap transition-all ${selectedRecipeId === r.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-[#161826] text-gray-500 border-white/10'}`}
                                     >
                                        {r.name}
                                     </button>
                                 ))}
                             </div>
                         </div>
                    </div>

                    {/* CHART AREA */}
                    <div className="bg-[#0d0f1a] rounded-3xl border border-white/5 p-6 shadow-xl relative overflow-hidden min-h-[500px]">
                        {graphData ? (
                            <div className="w-full h-full relative">
                                {/* Stats Header */}
                                <div className="flex justify-between items-start mb-6">
                                    <div>
                                        <h3 className="text-white font-black italic uppercase text-lg">
                                            {selectedRecipeId === 'ALL' ? 'TOTAL PERFORMA BISNIS' : recipes.find(r=>r.id===selectedRecipeId)?.name}
                                        </h3>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase">
                                            METRIK: {graphMode === 'laba' ? 'KEUNTUNGAN' : 'MODAL/HPP'}
                                        </p>
                                    </div>
                                    <div className={`text-3xl font-black italic ${graphMode === 'laba' ? 'text-green-500' : 'text-red-500'}`}>
                                        {graphData.points[graphData.points.length-1].y > graphData.points[0].y ? <TrendingUp size={32}/> : <TrendingDown size={32}/>}
                                    </div>
                                </div>

                                {/* SVG Graph */}
                                <div className="w-full aspect-[21/9] relative bg-gradient-to-b from-white/[0.02] to-transparent rounded-xl border border-white/5 p-4">
                                     <svg viewBox={`0 0 ${graphData.width} ${graphData.height}`} className="w-full h-full overflow-visible">
                                         {/* Grid Lines */}
                                         {[0, 0.25, 0.5, 0.75, 1].map(t => {
                                             const y = graphData.height - graphData.padding - t * (graphData.height - graphData.padding * 2);
                                             return (
                                                 <g key={t}>
                                                     <line x1={graphData.padding} y1={y} x2={graphData.width - graphData.padding} y2={y} stroke="white" strokeOpacity="0.05" strokeDasharray="4 4" />
                                                     <text x={graphData.padding - 10} y={y + 4} fill="#6b7280" fontSize="10" textAnchor="end" fontWeight="bold">
                                                         {(graphData.minVal + t * (graphData.maxVal - graphData.minVal)).toLocaleString('id-ID', { notation: "compact", compactDisplay: "short" })}
                                                     </text>
                                                 </g>
                                             )
                                         })}

                                         {/* The Line */}
                                         <path 
                                            d={graphData.pathD} 
                                            fill="none" 
                                            stroke={graphMode === 'laba' ? '#22c55e' : '#ef4444'} 
                                            strokeWidth="3" 
                                            strokeLinecap="round" 
                                            strokeLinejoin="round"
                                            className="drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]"
                                         />

                                         {/* Data Points */}
                                         {graphData.points.map((p, i) => {
                                              const px = graphData.padding + (i / (graphData.points.length - 1)) * (graphData.width - graphData.padding * 2);
                                              const py = graphData.height - graphData.padding - ((p.y - graphData.minVal) / (graphData.maxVal - graphData.minVal || 1)) * (graphData.height - graphData.padding * 2);
                                              
                                              return (
                                                  <g key={i} className="group/point cursor-pointer">
                                                      <circle cx={px} cy={py} r="4" fill="#161826" stroke={graphMode === 'laba' ? '#22c55e' : '#ef4444'} strokeWidth="2" />
                                                      <circle cx={px} cy={py} r="12" fill="transparent" />
                                                      
                                                      {/* Tooltip */}
                                                      <foreignObject x={px - 60} y={py - 70} width="120" height="60" className="opacity-0 group-hover/point:opacity-100 transition-opacity pointer-events-none">
                                                          <div className="bg-[#161826] border border-white/20 rounded p-2 text-center shadow-xl z-50 relative">
                                                              <div className="text-[10px] text-orange-500 font-black italic">{p.label}</div>
                                                              <div className="text-[8px] text-gray-400 font-bold mb-1">{new Date(p.date).toLocaleDateString()}</div>
                                                              <div className="text-[10px] font-black text-white">Rp {p.y.toLocaleString()}</div>
                                                          </div>
                                                      </foreignObject>
                                                      
                                                      {/* X Axis Label */}
                                                      <text x={px} y={graphData.height - 10} fill="#9ca3af" fontSize="9" textAnchor="middle" fontWeight="bold" className="uppercase">
                                                          {p.label}
                                                      </text>
                                                  </g>
                                              );
                                         })}
                                     </svg>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-[300px] text-gray-600">
                                <Calendar size={48} className="mb-4 opacity-50"/>
                                <p className="text-xs font-bold uppercase tracking-widest">MINIMAL 2 TAHAP UNTUK GRAFIK</p>
                                <p className="text-[9px] mt-2">Tambahkan tahap melalui panel konfigurasi di samping kiri atau gunakan Auto Fill.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HistoryPage;