import React, { useState } from 'react';
import { Plus, X, Calendar, Edit2, Check, Crown } from 'lucide-react';

interface SlotCardProps {
    id: number;
    data: any; // IngredientSlot or RecipeSlot or SimulationSlot
    isActive: boolean;
    isBest?: boolean; // New Prop for Crown
    onLoad: () => void;
    onSave: () => void;
    onDelete: () => void;
    onDateChange: (newDate: string) => void;
}

const SlotCard: React.FC<SlotCardProps> = ({ id, data, isActive, isBest, onLoad, onSave, onDelete, onDateChange }) => {
    const hasData = !!data;
    const isNewFormat = hasData && !Array.isArray(data);
    
    // Robust item counting for different slot types (Ingredient/Recipe uses .data, Simulation uses .plan)
    let itemCount = 0;
    if (hasData) {
        if (Array.isArray(data)) {
            itemCount = data.length;
        } else if (data.data && Array.isArray(data.data)) {
            itemCount = data.data.length;
        } else if (data.plan && Array.isArray(data.plan)) {
            itemCount = data.plan.length;
        }
    }
    
    // Date handling
    const rawDate = isNewFormat ? data.date : new Date().toISOString();
    const [isEditingDate, setIsEditingDate] = useState(false);
    const [tempDate, setTempDate] = useState(rawDate.split('T')[0]);

    const handleSaveDate = () => {
        onDateChange(new Date(tempDate).toISOString());
        setIsEditingDate(false);
    };

    return (
        <div className={`
            relative group min-w-[130px] bg-[#161826] border 
            ${isActive ? 'border-green-500/50' : isBest ? 'border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.1)]' : 'border-white/5'} 
            hover:border-orange-500/30 rounded-xl p-2.5 flex flex-col gap-2 transition-all shrink-0
        `}>
            {isBest && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#161826] border border-yellow-500/50 rounded-full p-1 z-20 shadow-lg animate-in zoom-in">
                    <Crown size={12} className="text-yellow-500 fill-yellow-500/20" />
                </div>
            )}

            <div className="flex justify-between items-center mt-1">
                <span className={`text-[10px] font-black italic ${isActive ? 'text-green-500' : isBest ? 'text-yellow-500' : 'text-gray-400'}`}>SLOT {id}</span>
                <span className={`text-[9px] font-bold ${hasData ? 'text-white' : 'text-gray-600 italic'}`}>
                    {hasData ? itemCount : 0} ITEM
                </span>
            </div>
            
            {/* Date Display / Edit */}
            <div className="h-5 flex items-center">
                {hasData && (
                    isEditingDate ? (
                        <div className="flex items-center gap-1 w-full animate-in fade-in">
                            <input 
                                type="date" 
                                className="w-full bg-black/30 text-[8px] text-white rounded px-1 outline-none border border-orange-500/50"
                                value={tempDate}
                                onChange={(e) => setTempDate(e.target.value)}
                            />
                            <button onClick={handleSaveDate} className="text-green-500 hover:text-white"><Check size={10}/></button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5 group/date cursor-pointer" onClick={() => setIsEditingDate(true)}>
                            <Calendar size={8} className="text-gray-500"/>
                            <span className="text-[9px] text-gray-500 font-mono">
                                {new Date(rawDate).toLocaleDateString('id-ID', {day: 'numeric', month:'numeric', year:'2-digit'})}
                            </span>
                            <Edit2 size={8} className="text-gray-600 opacity-0 group-hover/date:opacity-100 hover:text-orange-500 transition-all"/>
                        </div>
                    )
                )}
            </div>
            
            <div className="flex gap-1 mt-auto">
                <button 
                    onClick={onLoad}
                    disabled={!hasData}
                    className={`flex-1 py-1 rounded text-[8px] font-black uppercase italic transition-all ${!hasData ? 'bg-white/5 text-gray-600 opacity-50' : 'bg-white/5 hover:bg-orange-500 hover:text-white text-gray-400'}`}
                >
                    LOAD
                </button>
                <button 
                    onClick={onSave}
                    className="flex-1 py-1 bg-white/5 hover:bg-green-600 hover:text-white text-gray-400 rounded text-[8px] font-black uppercase italic transition-all"
                >
                    SAVE
                </button>
            </div>

            <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-lg z-10 hover:scale-110"
            >
                <X size={8} />
            </button>
        </div>
    );
};

export default SlotCard;