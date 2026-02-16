import React, { useMemo, useState } from 'react';
import { Recipe, Ingredient, SimulationPlanItem, SimulationSlot, OverheadItem } from '../types';
import { Plus, Trash2, Calculator, TrendingUp, TrendingDown, RefreshCcw, DollarSign, ChefHat, BarChart3, Crown, Wallet, Receipt, Percent, X } from 'lucide-react';
import SlotCard from './SlotCard';

interface Props {
    recipes: Recipe[];
    ingredients: Ingredient[];
    
    // Lifted State
    currentPlan: SimulationPlanItem[];
    currentPrices: {[key:string]: number};
    onUpdatePlan: (plan: SimulationPlanItem[]) => void;
    onUpdatePrices: (prices: {[key:string]: number}) => void;

    // Overhead Props
    overheadItems: OverheadItem[];
    onUpdateOverheads: (items: OverheadItem[]) => void;

    // Slot Management
    simulationSlots: {[key: number]: SimulationSlot};
    slotIds: number[];
    onSaveSlot: (id: number) => void;
    onLoadSlot: (id: number) => void;
    onDeleteSlot: (id: number) => void;
    onAddSlot: () => void;
    onDateChange: (id: number, date: string) => void;
}

const SimulationPage: React.FC<Props> = ({ 
    recipes, ingredients, currentPlan, currentPrices, onUpdatePlan, onUpdatePrices,
    overheadItems, onUpdateOverheads,
    simulationSlots, slotIds, onSaveSlot, onLoadSlot, onDeleteSlot, onAddSlot, onDateChange
}) => {

    // --- OVERHEAD LOCAL STATE ---
    const [newOverheadName, setNewOverheadName] = useState('');
    const [newOverheadAmount, setNewOverheadAmount] = useState('');
    const [newOverheadType, setNewOverheadType] = useState<'fixed' | 'percent' | 'per_portion'>('fixed');

    const handleAddRecipe = (recipeId: string) => {
        onUpdatePlan([...currentPlan, {
            id: crypto.randomUUID(),
            recipeId,
            quantity: 30 
        }]);
    };

    const handleRemovePlanItem = (index: number) => {
        const newPlan = [...currentPlan];
        newPlan.splice(index, 1);
        onUpdatePlan(newPlan);
    };

    const handleQuantityChange = (index: number, val: number) => {
        const newPlan = [...currentPlan];
        newPlan[index].quantity = val;
        onUpdatePlan(newPlan);
    };

    const handlePriceSimulation = (ingId: string, val: string) => {
        const num = parseFloat(val);
        const next = { ...currentPrices };
        if (isNaN(num)) {
            delete next[ingId]; 
        } else {
            next[ingId] = num;
        }
        onUpdatePrices(next);
    };

    const resetSimulation = () => {
        onUpdatePrices({});
    };

    // --- OVERHEAD HANDLERS ---
    const handleAddOverhead = () => {
        if (!newOverheadName || !newOverheadAmount) return;
        const newItem: OverheadItem = {
            id: crypto.randomUUID(),
            name: newOverheadName,
            amount: parseFloat(newOverheadAmount),
            type: newOverheadType
        };
        onUpdateOverheads([...overheadItems, newItem]);
        setNewOverheadName('');
        setNewOverheadAmount('');
    };

    const handleRemoveOverhead = (id: string) => {
        onUpdateOverheads(overheadItems.filter(i => i.id !== id));
    };

    // --- CALCULATIONS HELPERS ---
    
    // Helper to calculate financials for ANY plan + prices combo
    const calculateFinancials = (
        plan: SimulationPlanItem[], 
        prices: {[key:string]: number}, 
        baseRecipes: Recipe[], 
        baseIngredients: Ingredient[],
        overheads: OverheadItem[] = []
    ) => {
        const ingredientMap: {[key: string]: number} = {};
        
        // 1. Aggregation & Total Portions
        let totalPortions = 0;
        plan.forEach(item => {
            totalPortions += item.quantity;
            const recipe = baseRecipes.find(r => r.id === item.recipeId);
            if (!recipe) return;
            const scale = recipe.basePortion > 0 ? item.quantity / recipe.basePortion : 0;

            recipe.items.forEach(rItem => {
                if (!rItem.ingredientId) return;
                if (!ingredientMap[rItem.ingredientId]) ingredientMap[rItem.ingredientId] = 0;
                ingredientMap[rItem.ingredientId] += (rItem.amount * scale);
            });
        });

        // 2. Costs
        let totalOmset = 0;
        let totalModal = 0;

        plan.forEach(item => {
            const recipe = baseRecipes.find(r => r.id === item.recipeId);
            if (recipe) totalOmset += recipe.sellingPrice * item.quantity;
        });

        Object.entries(ingredientMap).forEach(([ingId, amount]) => {
            const ing = baseIngredients.find(i => i.id === ingId);
            const price = prices[ingId] !== undefined ? prices[ingId] : (ing ? ing.pricePerUnit : 0);
            totalModal += price * amount;
        });

        const grossProfit = totalOmset - totalModal;

        // 3. Overhead Calculation
        let totalOverhead = 0;
        overheads.forEach(ov => {
            if (ov.type === 'fixed') totalOverhead += ov.amount;
            else if (ov.type === 'percent') totalOverhead += (totalOmset * (ov.amount / 100));
            else if (ov.type === 'per_portion') totalOverhead += (totalPortions * ov.amount);
        });

        const netProfit = grossProfit - totalOverhead;

        return { 
            omset: totalOmset, 
            modal: totalModal, 
            grossProfit, 
            overhead: totalOverhead, 
            netProfit 
        };
    };

    // Current State Calculations
    const currentAggregation = useMemo(() => {
        const map: {[key: string]: { amount: number, originalPrice: number }} = {};
        currentPlan.forEach(item => {
            const recipe = recipes.find(r => r.id === item.recipeId);
            if (!recipe) return;
            const scale = recipe.basePortion > 0 ? item.quantity / recipe.basePortion : 0;
            recipe.items.forEach(rItem => {
                if (!rItem.ingredientId) return;
                if (!map[rItem.ingredientId]) {
                    const ing = ingredients.find(i => i.id === rItem.ingredientId);
                    map[rItem.ingredientId] = { amount: 0, originalPrice: ing ? ing.pricePerUnit : 0 };
                }
                map[rItem.ingredientId].amount += (rItem.amount * scale);
            });
        });
        return map;
    }, [currentPlan, recipes, ingredients]);

    const financials = useMemo(() => {
        // Real uses DB prices, Sim uses simulated prices
        // Both use current Overheads state
        const real = calculateFinancials(currentPlan, {}, recipes, ingredients, overheadItems);
        const sim = calculateFinancials(currentPlan, currentPrices, recipes, ingredients, overheadItems);
        return {
            omset: sim.omset,
            modalReal: real.modal,
            modalSim: sim.modal,
            grossReal: real.grossProfit,
            grossSim: sim.grossProfit,
            overhead: sim.overhead,
            netReal: real.netProfit,
            netSim: sim.netProfit
        };
    }, [currentPlan, currentPrices, recipes, ingredients, overheadItems]);

    // --- COMPARISON & BEST SLOT LOGIC ---
    
    // 1. Pre-calculate all slots financials
    const allSlotFinancials = useMemo(() => {
        const results: {[key: number]: {omset: number, modal: number, netProfit: number} | null} = {};
        slotIds.forEach(id => {
            const slot = simulationSlots[id];
            if (slot) {
                // Use slot's overheads if available, otherwise empty array
                const slotOverheads = slot.overheads || [];
                const res = calculateFinancials(slot.plan, slot.prices, recipes, ingredients, slotOverheads);
                results[id] = { omset: res.omset, modal: res.modal, netProfit: res.netProfit };
            } else {
                results[id] = null;
            }
        });
        return results;
    }, [simulationSlots, recipes, ingredients, slotIds]);

    // 2. Find Best Profit (Crown Logic) - Based on Net Profit now
    const bestSlotId = useMemo(() => {
        let maxProfit = financials.netSim;
        let bestId: number | 'current' = 'current';

        slotIds.forEach(id => {
            const fin = allSlotFinancials[id];
            if (fin && fin.netProfit > maxProfit) {
                maxProfit = fin.netProfit;
                bestId = id;
            }
        });
        return bestId;
    }, [financials, allSlotFinancials, slotIds]);

    // 3. Filter Duplicates for Table
    const uniqueSlotsForTable = useMemo(() => {
        return slotIds.filter(id => {
            const fin = allSlotFinancials[id];
            if (!fin) return true; 
            
            const isSame = 
                Math.abs(fin.netProfit - financials.netSim) < 1 &&
                Math.abs(fin.omset - financials.omset) < 1;
            
            return !isSame; 
        });
    }, [slotIds, allSlotFinancials, financials]);


    const modalDiff = financials.modalSim - financials.modalReal;
    const netDiff = financials.netSim - financials.netReal;

    return (
        <div className="animate-in fade-in duration-500 w-full pr-4 pb-32">
             {/* HEADER */}
             <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div className="flex items-center gap-3">
                    <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                    <div>
                        <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">KALKULATOR BISNIS</h2>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">SIMULASI LABA BERSIH (NET PROFIT)</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={resetSimulation}
                        disabled={Object.keys(currentPrices).length === 0}
                        className="bg-[#161826] hover:bg-orange-500 hover:text-white border border-white/10 text-gray-300 px-4 py-2 rounded-xl font-black uppercase italic text-[10px] transition-all flex items-center gap-2 shadow-lg disabled:opacity-50"
                    >
                        <RefreshCcw size={14}/> RESET HARGA
                    </button>
                </div>
            </div>

            {/* SIMULATION SLOTS */}
            <div className="mb-8 overflow-x-auto custom-scrollbar pb-2">
                <div className="flex gap-2 items-end">
                    {slotIds.map(slotId => (
                        <SlotCard 
                            key={slotId}
                            id={slotId}
                            data={simulationSlots[slotId]}
                            isActive={false}
                            isBest={typeof bestSlotId === 'number' && bestSlotId === slotId}
                            onLoad={() => onLoadSlot(slotId)}
                            onSave={() => onSaveSlot(slotId)}
                            onDelete={() => onDeleteSlot(slotId)}
                            onDateChange={(date) => onDateChange(slotId, date)}
                        />
                    ))}
                    <button 
                        onClick={onAddSlot}
                        className="min-w-[40px] h-[70px] bg-[#161826] border border-dashed border-white/10 rounded-xl flex items-center justify-center text-gray-600 hover:text-orange-500 hover:border-orange-500/30 transition-all shrink-0 mb-0.5"
                        title="Tambah Slot Simulasi"
                    >
                        <Plus size={16} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mb-10">
                
                {/* COLUMN 1: MENU PLANNER (3 cols) */}
                <div className="xl:col-span-3 flex flex-col gap-6">
                    <div className="bg-[#0d0f1a] rounded-3xl border border-white/5 p-6 shadow-xl h-full flex flex-col">
                        <h3 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest mb-4 flex items-center gap-2">
                            <ChefHat size={14}/> RENCANA MASAK
                        </h3>
                        
                        {/* Add Recipe Dropdown */}
                        <div className="relative mb-4 group shrink-0">
                             <select 
                                className="w-full bg-[#161826] border border-orange-500/30 rounded-xl px-4 py-3 text-white font-bold text-xs uppercase outline-none appearance-none cursor-pointer hover:bg-[#1c1f30] transition-colors"
                                onChange={(e) => {
                                    if(e.target.value) {
                                        handleAddRecipe(e.target.value);
                                        e.target.value = "";
                                    }
                                }}
                             >
                                <option value="">+ TAMBAH MENU...</option>
                                {recipes.sort((a,b) => a.name.localeCompare(b.name)).map(r => (
                                    <option key={r.id} value={r.id}>{r.name} (Rp {r.sellingPrice.toLocaleString()})</option>
                                ))}
                             </select>
                             <div className="absolute right-4 top-1/2 -translate-y-1/2 text-orange-500 pointer-events-none"><Plus size={14}/></div>
                        </div>

                        {/* List Plan */}
                        <div className="space-y-2 flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-[300px]">
                            {currentPlan.length === 0 && (
                                <div className="text-center py-10 text-gray-600 border border-dashed border-white/5 rounded-2xl">
                                    <p className="text-[10px] font-bold uppercase">BELUM ADA MENU</p>
                                    <p className="text-[9px]">Pilih resep untuk mulai menghitung</p>
                                </div>
                            )}
                            {currentPlan.map((item, idx) => {
                                const recipe = recipes.find(r => r.id === item.recipeId);
                                return (
                                    <div key={item.id} className="bg-[#161826] p-3 rounded-xl border border-white/5 flex items-center gap-3 animate-in slide-in-from-left-2 fade-in">
                                        <div className="flex-1">
                                            <div className="text-xs font-black text-white italic uppercase">{recipe?.name}</div>
                                            <div className="text-[9px] text-gray-500 font-bold">Base: {recipe?.basePortion} Porsi</div>
                                        </div>
                                        <div className="flex items-center gap-2 bg-black/20 rounded-lg p-1 border border-white/5">
                                            <input 
                                                type="number" 
                                                className="w-12 bg-transparent text-center text-orange-500 font-black text-sm outline-none"
                                                value={item.quantity}
                                                onChange={(e) => handleQuantityChange(idx, parseFloat(e.target.value) || 0)}
                                            />
                                            <span className="text-[8px] text-gray-500 font-bold uppercase pr-2">X</span>
                                        </div>
                                        <button onClick={() => handleRemovePlanItem(idx)} className="text-gray-600 hover:text-red-500 transition-colors">
                                            <Trash2 size={14}/>
                                        </button>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>

                {/* COLUMN 2: INGREDIENT SIMULATION (5 cols) */}
                <div className="xl:col-span-5 flex flex-col gap-6">
                    <div className="bg-[#0d0f1a] rounded-3xl border border-white/5 p-6 shadow-xl h-full flex flex-col">
                        <h3 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest mb-4 flex items-center gap-2">
                            <Calculator size={14}/> SIMULASI BAHAN BAKU (HPP)
                        </h3>
                        
                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 min-h-[300px]">
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-[#0d0f1a] z-10 shadow-sm">
                                    <tr className="text-[8px] font-black text-gray-500 uppercase italic tracking-widest border-b border-white/5">
                                        <th className="pb-3 pl-2">BAHAN & KEBUTUHAN</th>
                                        <th className="pb-3 text-right">DB PRICE</th>
                                        <th className="pb-3 text-right w-24">SIMULASI</th>
                                        <th className="pb-3 text-right w-12">%</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {Object.entries(currentAggregation).map(([ingId, data]: [string, { amount: number, originalPrice: number }]) => {
                                        const ing = ingredients.find(i => i.id === ingId);
                                        if(!ing) return null;
                                        
                                        const currentSimPrice = currentPrices[ingId] !== undefined ? currentPrices[ingId] : data.originalPrice;
                                        const diff = currentSimPrice - data.originalPrice;
                                        const percent = data.originalPrice > 0 ? (diff / data.originalPrice) * 100 : 0;
                                        const isChanged = diff !== 0;

                                        return (
                                            <tr key={ingId} className={`group hover:bg-white/[0.02] transition-colors ${isChanged ? 'bg-orange-500/[0.03]' : ''}`}>
                                                <td className="py-3 pl-2">
                                                    <div className="text-[10px] font-bold text-white uppercase">{ing.name}</div>
                                                    <div className="text-[9px] text-orange-500 font-mono">Total: {parseFloat(data.amount.toFixed(2))} {ing.unit}</div>
                                                </td>
                                                <td className="py-3 text-right text-[10px] text-gray-400 font-mono">
                                                    {Math.round(data.originalPrice).toLocaleString()}
                                                </td>
                                                <td className="py-3 text-right">
                                                    <input 
                                                        type="number"
                                                        className={`w-20 bg-[#161826] border rounded-lg px-2 py-1 text-right text-[10px] font-bold outline-none focus:border-orange-500 transition-all ${isChanged ? 'border-orange-500/50 text-white' : 'border-white/10 text-gray-400'}`}
                                                        placeholder={data.originalPrice.toString()}
                                                        value={currentPrices[ingId] ?? ''}
                                                        onChange={(e) => handlePriceSimulation(ingId, e.target.value)}
                                                    />
                                                </td>
                                                <td className="py-3 text-right">
                                                    {isChanged && (
                                                        <div className={`text-[9px] font-black italic flex justify-end items-center gap-0.5 ${percent > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                                            {percent > 0 ? <TrendingUp size={10}/> : <TrendingDown size={10}/>}
                                                            {Math.abs(percent).toFixed(0)}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* COLUMN 3: OVERHEAD & FINANCIAL (4 cols) */}
                <div className="xl:col-span-4 flex flex-col gap-6">
                    
                    {/* OVERHEAD PANEL */}
                    <div className="bg-[#0d0f1a] rounded-3xl border border-white/5 p-6 shadow-xl">
                        <h3 className="text-[11px] font-black italic uppercase text-blue-400 tracking-widest mb-4 flex items-center gap-2">
                            <Wallet size={14}/> BIAYA OPERASIONAL (OVERHEAD)
                        </h3>
                        
                        {/* Input Row */}
                        <div className="flex gap-2 mb-4 items-end bg-black/20 p-2 rounded-xl border border-white/5">
                            <div className="flex-1">
                                <label className="text-[8px] text-gray-500 font-bold block mb-1">NAMA BIAYA</label>
                                <input 
                                    className="w-full bg-[#161826] border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[10px] uppercase outline-none"
                                    placeholder="Contoh: Listrik"
                                    value={newOverheadName}
                                    onChange={(e) => setNewOverheadName(e.target.value)}
                                />
                            </div>
                            <div className="w-20">
                                <label className="text-[8px] text-gray-500 font-bold block mb-1">NOMINAL</label>
                                <input 
                                    type="number"
                                    className="w-full bg-[#161826] border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[10px] outline-none"
                                    placeholder="0"
                                    value={newOverheadAmount}
                                    onChange={(e) => setNewOverheadAmount(e.target.value)}
                                />
                            </div>
                            <div className="w-24">
                                <label className="text-[8px] text-gray-500 font-bold block mb-1">TIPE</label>
                                <select 
                                    className="w-full bg-[#161826] border border-white/10 rounded-lg px-2 py-1.5 text-white font-bold text-[10px] outline-none cursor-pointer"
                                    value={newOverheadType}
                                    onChange={(e) => setNewOverheadType(e.target.value as any)}
                                >
                                    <option value="fixed">FIX (Rp)</option>
                                    <option value="percent">% OMSET</option>
                                    <option value="per_portion">/ PORSI</option>
                                </select>
                            </div>
                            <button 
                                onClick={handleAddOverhead}
                                className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-colors"
                            >
                                <Plus size={14}/>
                            </button>
                        </div>

                        {/* List */}
                        <div className="space-y-2 max-h-[150px] overflow-y-auto custom-scrollbar">
                            {overheadItems.length === 0 && <p className="text-center text-[9px] text-gray-600 italic py-2">Belum ada biaya tambahan.</p>}
                            {overheadItems.map(item => (
                                <div key={item.id} className="flex justify-between items-center bg-[#161826] p-2 rounded-lg border border-white/5 group">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded bg-blue-500/10 flex items-center justify-center text-blue-500">
                                            {item.type === 'fixed' ? <Receipt size={12}/> : item.type === 'percent' ? <Percent size={12}/> : <ChefHat size={12}/>}
                                        </div>
                                        <div>
                                            <div className="text-[10px] font-bold text-white uppercase">{item.name}</div>
                                            <div className="text-[9px] text-gray-500">
                                                {item.type === 'fixed' ? 'Biaya Tetap' : item.type === 'percent' ? '% dari Omset' : 'Per Porsi Masak'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-[10px] font-mono font-bold text-gray-300">
                                            {item.type === 'percent' ? `${item.amount}%` : `Rp ${item.amount.toLocaleString()}`}
                                        </span>
                                        <button onClick={() => handleRemoveOverhead(item.id)} className="text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                                            <X size={12}/>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* FINANCIAL SUMMARY CARD */}
                    <div className={`rounded-3xl border p-6 shadow-2xl relative overflow-hidden flex-1 ${bestSlotId === 'current' ? 'bg-gradient-to-br from-yellow-500/10 to-[#0d0f1a] border-yellow-500/30' : 'bg-gradient-to-b from-[#161826] to-[#0d0f1a] border-white/10'}`}>
                        {bestSlotId === 'current' && (
                            <div className="absolute top-0 right-0 p-4">
                                <Crown size={32} className="text-yellow-500 opacity-20 rotate-12" />
                            </div>
                        )}
                        <h3 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest mb-6 flex items-center gap-2">
                            <DollarSign size={14}/> PROFITABILITY
                        </h3>

                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] text-gray-500 font-bold uppercase">TOTAL OMSET</span>
                                <span className="text-sm font-black text-white italic">Rp {financials.omset.toLocaleString()}</span>
                            </div>
                            
                            <div className="flex justify-between items-center text-red-400">
                                <span className="text-[10px] font-bold uppercase">(-) BAHAN BAKU (HPP)</span>
                                <span className="text-sm font-mono font-bold">Rp {Math.round(financials.modalSim).toLocaleString()}</span>
                            </div>

                            <div className="flex justify-between items-center text-blue-400">
                                <span className="text-[10px] font-bold uppercase">(-) OVERHEAD & OPS</span>
                                <span className="text-sm font-mono font-bold">Rp {Math.round(financials.overhead).toLocaleString()}</span>
                            </div>

                            <div className="w-full h-px bg-white/10 my-2"></div>

                            {/* LABA BERSIH */}
                            <div className="bg-black/40 p-4 rounded-2xl border border-white/10 text-center">
                                <p className="text-[9px] text-green-500 font-black uppercase italic tracking-widest mb-1">LABA BERSIH (NET PROFIT)</p>
                                <p className={`text-3xl font-black italic tracking-tight ${financials.netSim > 0 ? 'text-green-500' : 'text-red-500'}`}>
                                    Rp {Math.round(financials.netSim).toLocaleString()}
                                </p>
                                {netDiff !== 0 && (
                                    <p className={`text-[9px] font-bold mt-1 ${netDiff > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                        {netDiff > 0 ? 'LEBIH BAIK' : 'LEBIH BURUK'} DARI REALITA (Diff: {Math.round(netDiff).toLocaleString()})
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

            </div>

            {/* COMPARISON TABLE */}
            <div className="bg-[#0d0f1a] rounded-3xl border border-white/5 p-6 shadow-xl mb-10">
                 <h3 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest mb-6 flex items-center gap-2">
                    <BarChart3 size={14}/> PERBANDINGAN SLOT SIMULASI
                 </h3>
                 <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full min-w-[800px]">
                        <thead>
                            <tr className="border-b border-white/5 text-[9px] font-black text-gray-500 uppercase italic">
                                <th className="text-left py-4 pl-4">METRIK KEUANGAN</th>
                                <th className="text-right py-4 bg-orange-500/10 text-orange-500 rounded-t-lg">
                                    <div className="flex items-center justify-end gap-2">
                                        SIMULASI SEKARANG (LIVE)
                                        {bestSlotId === 'current' && <Crown size={12} className="text-yellow-500 fill-yellow-500"/>}
                                    </div>
                                </th>
                                {uniqueSlotsForTable.map(id => (
                                    <th key={id} className="text-right py-4 text-gray-400">
                                        <div className="flex items-center justify-end gap-2">
                                            SLOT {id}
                                            {typeof bestSlotId === 'number' && bestSlotId === id && <Crown size={12} className="text-yellow-500 fill-yellow-500"/>}
                                        </div>
                                        <span className="text-[8px] font-medium opacity-60 block mt-0.5">{simulationSlots[id] ? new Date(simulationSlots[id].date).toLocaleDateString() : '(KOSONG)'}</span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {['TOTAL OMSET', 'TOTAL MODAL', 'NET PROFIT'].map((metric, idx) => {
                                const rowKey = idx === 0 ? 'omset' : idx === 1 ? 'modal' : 'netProfit';
                                const currentVal = financials[rowKey === 'omset' ? 'omset' : rowKey === 'modal' ? 'modalSim' : 'netSim'];
                                
                                return (
                                    <tr key={metric} className="group hover:bg-white/[0.02]">
                                        <td className="py-4 pl-4 font-bold text-gray-400 text-xs">{metric}</td>
                                        
                                        {/* Live Data */}
                                        <td className="py-4 text-right font-black italic text-sm text-white bg-white/[0.02]">
                                            Rp {Math.round(currentVal).toLocaleString()}
                                        </td>

                                        {/* Slots Data */}
                                        {uniqueSlotsForTable.map(id => {
                                            const fin = allSlotFinancials[id];
                                            let val = 0;
                                            let percent = 0;
                                            let diff = 0;
                                            
                                            if (fin) {
                                                val = fin[rowKey as keyof typeof fin];
                                                diff = val - currentVal;
                                                percent = currentVal !== 0 ? (diff / currentVal) * 100 : 0;
                                            }

                                            // Determine Color Logic
                                            const isGood = rowKey === 'modal' ? diff < 0 : diff > 0;
                                            const colorClass = Math.abs(percent) < 0.1 ? 'text-gray-500' : isGood ? 'text-green-500' : 'text-red-500';

                                            return (
                                                <td key={id} className="py-4 text-right">
                                                    <div className="font-mono text-xs text-gray-400">
                                                        {fin ? `Rp ${Math.round(val).toLocaleString()}` : '-'}
                                                    </div>
                                                    {fin && Math.abs(percent) >= 0.1 && (
                                                        <div className={`text-[9px] font-black italic mt-1 ${colorClass}`}>
                                                            {diff > 0 ? '+' : ''}{percent.toFixed(1)}%
                                                        </div>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                 </div>
            </div>

        </div>
    );
};

export default SimulationPage;