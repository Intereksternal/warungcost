
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, Save, Trash2, Plus, Edit3, Sparkles, Loader2, X, ClipboardList, Copy,
  LayoutGrid, Network, Filter, ArrowRight, Link2, Crown, Unlink, GitCommit, CornerDownRight,
  FolderPlus, FolderOpen, Layers, Pencil, Maximize2, List, Calendar, DollarSign, TrendingUp, Users, User, ChevronRight, CornerRightDown,
  RefreshCcw, FileJson, CheckCircle2, AlertTriangle, ArrowDownToLine, Archive, HardDriveDownload, Database, Utensils, Calculator, History,
  Image as ImageIcon, Cloud, CloudOff
} from 'lucide-react';

import { Ingredient, Recipe, AppTab, ReceiptProfile, HistoryPoint, SimulationPlanItem, OverheadItem } from './types';
import { parseShoppingText, parseRecipeText } from './services/geminiService';
import { DEFAULT_INGREDIENTS, DEFAULT_RECIPES, DEFAULT_PROFILES } from './data/seed';
import * as fb from './services/firebaseService';

import Navigation from './components/Navigation';
import GlobalFloatingProgress from './components/GlobalFloatingProgress';
import IngredientPreviewCard from './components/IngredientPreviewCard';
import EditRecipeModal from './components/EditRecipeModal';
import RecipeGroupModal from './components/RecipeGroupModal';
import ComparePage from './components/ComparePage';
import RecipeHub from './components/RecipeHub';
import LogicPage from './components/LogicPage';
import HistoryPage from './components/HistoryPage';
import SimulationPage from './components/SimulationPage';
import ConfirmationModal from './components/ConfirmationModal';
import IngredientInputModal from './components/IngredientInputModal';
import LogicImpactModal from './components/LogicImpactModal';
import SlotCard from './components/SlotCard';
import RestoreConflictModal from './components/RestoreConflictModal';
import BackupSelectionModal from './components/BackupSelectionModal';
import CloudSyncPage from './components/CloudSyncPage';

const STORAGE_KEYS = {
  INGREDIENTS_MASTER: 'warung_v18_ingredients_master',
  RECIPES_MASTER: 'warung_v18_recipes_master', 
  INGREDIENT_SLOTS: 'warung_v18_ingredient_slots',
  RECIPE_SLOTS: 'warung_v18_recipe_slots',
  SIMULATION_SLOTS: 'warung_v18_simulation_slots',
  SIMULATION_STATE: 'warung_v18_simulation_state', 
  SIMULATION_OVERHEADS: 'warung_v18_simulation_overheads',
  PROFILES: 'warung_v18_profiles',
  SLOT_LIST: 'warung_v18_slot_list',
  RECIPE_SLOT_LIST: 'warung_v18_recipe_slot_list',
  SIMULATION_SLOT_LIST: 'warung_v18_simulation_slot_list',
  ACTIVE_SLOT: 'warung_v18_active_slot',
  LOGIC_RATIOS: 'warung_v18_logic_ratios',
  LOGIC_MASTERS: 'warung_v18_logic_masters',
  HISTORY_POINTS: 'warung_v18_history_points',
  CUSTOM_GROUPS: 'warung_v18_custom_groups',
};

// ... (Helper functions remain unchanged) ...
interface RecipeNode {
    name: string;
    fullName: string;
    recipes: Recipe[];
    subGroups: { [key: string]: RecipeNode };
}

const formatDateDisplay = (dateStr: string) => {
  if (!dateStr) return "-";
  const cleanDate = dateStr.split('T')[0];
  const [year, month, day] = cleanDate.split('-');
  return `${parseInt(day)}/${parseInt(month)}/${year}`;
};

const getMonthYearName = () => {
   const date = new Date();
   return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

const normalizeName = (name: string) => name.toLowerCase().trim().replace(/\s+/g, ' ');

const calculateRecipeFinancials = (r: Recipe, ingredients: Ingredient[]) => {
    let costTotal = 0;
    r.items.forEach(item => {
        const ing = ingredients.find(i => i.id === item.ingredientId);
        if (ing) {
            costTotal += ing.pricePerUnit * item.amount;
        }
    });
    const costPerPortion = r.basePortion > 0 ? costTotal / r.basePortion : 0;
    const pricePerPortion = r.sellingPrice;
    const priceTotal = r.sellingPrice * r.basePortion;
    const profitPerPortion = pricePerPortion - costPerPortion;
    const profitTotal = priceTotal - costTotal;
    const margin = pricePerPortion > 0 ? (profitPerPortion / pricePerPortion) * 100 : 0;
    
    return { costTotal, costPerPortion, priceTotal, pricePerPortion, profitTotal, profitPerPortion, margin };
};

const getNestedGroups = (recipesList: Recipe[]): RecipeNode => {
    const root: RecipeNode = { name: 'ROOT', fullName: '', recipes: [], subGroups: {} };
    recipesList.forEach(r => {
        const groupPath = r.group ? r.group.split('/') : ['LAINNYA'];
        let current = root;
        let currentPath = '';
        groupPath.forEach((part, index) => {
            currentPath = currentPath ? `${currentPath}/${part}` : part;
            if (!current.subGroups[part]) current.subGroups[part] = { name: part, fullName: currentPath, recipes: [], subGroups: {} };
            current = current.subGroups[part];
            if (index === groupPath.length - 1) current.recipes.push(r);
        });
    });
    return root;
};

// Recursive Tree Component for Compact View
interface RecursiveCompactViewProps {
    node: RecipeNode;
    depth?: number;
    ingredients: Ingredient[];
    setEditingRecipe: (r: Recipe) => void;
    metric: 'profit' | 'price';
}

const RecursiveCompactView: React.FC<RecursiveCompactViewProps> = ({ node, depth = 0, ingredients, setEditingRecipe, metric }) => {
    const hasChildren = Object.keys(node.subGroups).length > 0;
    const hasRecipes = node.recipes.length > 0;
    if (!hasChildren && !hasRecipes && depth > 0) return null;

    return (
        <div className="flex flex-col">
            {depth > 0 && (
                <div className="flex items-center gap-2 mb-2 relative">
                    <div className="absolute -left-4 top-1/2 w-4 h-px bg-white/10"></div>
                    <div className="flex items-center gap-2 px-2 py-1 bg-white/[0.02] rounded border border-white/5">
                        <FolderOpen size={12} className="text-blue-500"/>
                        <span className="text-xs font-black text-white uppercase italic tracking-wide">{node.name}</span>
                        <span className="text-[9px] text-gray-500 font-mono">({node.recipes.length})</span>
                    </div>
                </div>
            )}
            <div className={`flex flex-col ${depth > 0 ? 'pl-6 border-l border-white/10 ml-2 relative' : ''}`}>
                {node.recipes.map(recipe => {
                    const financials = calculateRecipeFinancials(recipe, ingredients);
                    const displayValue = metric === 'profit' ? financials.profitPerPortion : financials.pricePerPortion;
                    const displayColor = metric === 'profit' ? 'text-green-500' : 'text-orange-500';
                    return (
                        <div key={recipe.id} className="relative group flex items-center justify-between text-sm py-1.5 hover:bg-white/[0.02] rounded px-2 transition-colors cursor-pointer mb-1" onClick={() => setEditingRecipe(recipe)}>
                            <div className="absolute -left-6 top-1/2 w-4 h-px bg-white/10"></div>
                            <span className="font-bold text-gray-300 group-hover:text-white uppercase text-[11px] truncate pr-2">{recipe.name}</span>
                            <div className="flex-1 border-b border-dashed border-white/10 mx-2 opacity-30"></div>
                            <div className="text-right">
                                <div className={`font-black ${displayColor} text-[11px]`}>Rp {Math.round(displayValue).toLocaleString()}</div>
                                <div className="text-[8px] text-gray-600 font-bold">PER PORSI</div>
                            </div>
                        </div>
                    );
                })}
                {(Object.values(node.subGroups) as RecipeNode[]).sort((a,b) => a.name.localeCompare(b.name)).map(sub => (
                    <RecursiveCompactView key={sub.fullName} node={sub} depth={depth + 1} ingredients={ingredients} setEditingRecipe={setEditingRecipe} metric={metric}/>
                ))}
            </div>
        </div>
    );
};

const App = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('input');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [profiles, setProfiles] = useState<ReceiptProfile[]>([]);
  
  // Empty Groups State
  const [customGroups, setCustomGroups] = useState<string[]>([]);

  // Slots State
  const [ingredientSlots, setIngredientSlots] = useState<any>({});
  const [recipeSlots, setRecipeSlots] = useState<any>({});
  const [simulationSlots, setSimulationSlots] = useState<any>({});
  
  // Persistent Simulation State
  const [simulationState, setSimulationState] = useState<{plan: SimulationPlanItem[], prices: {[key:string]: number}}>({
      plan: [],
      prices: {}
  });
  
  // Overhead State
  const [overheadItems, setOverheadItems] = useState<OverheadItem[]>([]);

  // History Points State
  const [historyPoints, setHistoryPoints] = useState<HistoryPoint[]>([]);

  // Logic State
  const [logicRatios, setLogicRatios] = useState<{[key:string]: number}>({});
  const [logicMasters, setLogicMasters] = useState<{[key:string]: string}>({});

  const [processState, setProcessState] = useState({ active: false, type: '', progress: 0 });
  const [shoppingText, setShoppingText] = useState('');
  const [parsedShopping, setParsedShopping] = useState<any>(null);
  const [hubData, setHubData] = useState({ rawText: '', parsedRecipe: null });
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [slotIds, setSlotIds] = useState<number[]>([1, 2, 3, 4, 5]);
  const [recipeSlotIds, setRecipeSlotIds] = useState<number[]>([1, 2, 3, 4, 5]);
  const [simulationSlotIds, setSimulationSlotIds] = useState<number[]>([1, 2, 3]);

  // Cloud State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const lastBackupTime = useRef<number>(Date.now());
  const hasUnsavedChanges = useRef<boolean>(false);

  // View States
  const [ingredientViewMode, setIngredientViewMode] = useState<'grid' | 'map'>('grid');
  const [showLogicMode, setShowLogicMode] = useState(false);
  const [activeLetter, setActiveLetter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeRecipeGroup, setActiveRecipeGroup] = useState<string>('ALL');
  const [recipeViewMode, setRecipeViewMode] = useState<'grid' | 'detail' | 'compact'>('grid');
  const [recipeDisplayMetric, setRecipeDisplayMetric] = useState<'profit' | 'price'>('profit');
  const [detailViewBasis, setDetailViewBasis] = useState<'portion' | 'total'>('portion');
  
  // Modals
  const [groupModal, setGroupModal] = useState<{isOpen: boolean, initialGroup?: string, defaultParent?: string}>({ isOpen: false });
  const [restoreStaging, setRestoreStaging] = useState<{data: any, stats: any} | null>(null);
  const [conflictData, setConflictData] = useState<any | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [restoreReport, setRestoreReport] = useState<any>(null);
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; title: string; message: string | React.ReactNode; confirmLabel?: string; isDanger?: boolean; onConfirm: () => void; }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });
  const [ingredientModal, setIngredientModal] = useState<{ isOpen: boolean; mode: 'add' | 'edit'; data?: Ingredient; }>({ isOpen: false, mode: 'add' });
  const [impactModal, setImpactModal] = useState<{ isOpen: boolean; sourceItem: Ingredient | null; impacts: any[]; pendingUpdate: Ingredient | null; }>({ isOpen: false, sourceItem: null, impacts: [], pendingUpdate: null });


  // Load Data
  useEffect(() => {
    const load = (key: string, setter: any, def: any) => {
      const saved = localStorage.getItem(key);
      if (saved) {
        try {
            setter(JSON.parse(saved));
        } catch(e) { setter(def); }
      } else {
        setter(def);
      }
    };
    load(STORAGE_KEYS.INGREDIENTS_MASTER, setIngredients, DEFAULT_INGREDIENTS);
    load(STORAGE_KEYS.RECIPES_MASTER, setRecipes, DEFAULT_RECIPES);
    load(STORAGE_KEYS.PROFILES, setProfiles, DEFAULT_PROFILES);
    load(STORAGE_KEYS.INGREDIENT_SLOTS, setIngredientSlots, {});
    load(STORAGE_KEYS.RECIPE_SLOTS, setRecipeSlots, {});
    load(STORAGE_KEYS.SIMULATION_SLOTS, setSimulationSlots, {});
    load(STORAGE_KEYS.SIMULATION_STATE, setSimulationState, {plan: [], prices: {}});
    load(STORAGE_KEYS.SIMULATION_OVERHEADS, setOverheadItems, []);
    load(STORAGE_KEYS.SLOT_LIST, setSlotIds, [1, 2, 3, 4, 5]);
    load(STORAGE_KEYS.RECIPE_SLOT_LIST, setRecipeSlotIds, [1, 2, 3, 4, 5]);
    load(STORAGE_KEYS.SIMULATION_SLOT_LIST, setSimulationSlotIds, [1, 2, 3]);
    load(STORAGE_KEYS.LOGIC_RATIOS, setLogicRatios, {});
    load(STORAGE_KEYS.LOGIC_MASTERS, setLogicMasters, {});
    load(STORAGE_KEYS.CUSTOM_GROUPS, setCustomGroups, []);

    const savedPoints = localStorage.getItem(STORAGE_KEYS.HISTORY_POINTS);
    if(savedPoints) {
        try { setHistoryPoints(JSON.parse(savedPoints)); } catch(e) { setHistoryPoints([{id: 'init', recipeSource: 'current', ingredientSource: 'current'}]); }
    } else {
        setHistoryPoints([{id: 'init', recipeSource: 'current', ingredientSource: 'current'}]);
    }

    const savedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_SLOT);
    if(savedActive) setActiveSlot(parseInt(savedActive));

    // Firebase Auth
    fb.subscribeToAuth(setCurrentUser);
  }, []);

  // Save Data
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.INGREDIENTS_MASTER, JSON.stringify(ingredients)); hasUnsavedChanges.current = true; }, [ingredients]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.RECIPES_MASTER, JSON.stringify(recipes)); hasUnsavedChanges.current = true; }, [recipes]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles)); }, [profiles]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.INGREDIENTS_MASTER, JSON.stringify(ingredients)); hasUnsavedChanges.current = true; }, [ingredients]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.RECIPES_MASTER, JSON.stringify(recipes)); hasUnsavedChanges.current = true; }, [recipes]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles)); }, [profiles]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.INGREDIENT_SLOTS, JSON.stringify(ingredientSlots)); hasUnsavedChanges.current = true; }, [ingredientSlots]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.RECIPE_SLOTS, JSON.stringify(recipeSlots)); hasUnsavedChanges.current = true; }, [recipeSlots]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SIMULATION_SLOTS, JSON.stringify(simulationSlots)); }, [simulationSlots]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SIMULATION_STATE, JSON.stringify(simulationState)); }, [simulationState]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SIMULATION_OVERHEADS, JSON.stringify(overheadItems)); }, [overheadItems]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.LOGIC_RATIOS, JSON.stringify(logicRatios)); hasUnsavedChanges.current = true; }, [logicRatios]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.LOGIC_MASTERS, JSON.stringify(logicMasters)); hasUnsavedChanges.current = true; }, [logicMasters]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.HISTORY_POINTS, JSON.stringify(historyPoints)); hasUnsavedChanges.current = true; }, [historyPoints]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SLOT_LIST, JSON.stringify(slotIds)); }, [slotIds]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.RECIPE_SLOT_LIST, JSON.stringify(recipeSlotIds)); }, [recipeSlotIds]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SIMULATION_SLOT_LIST, JSON.stringify(simulationSlotIds)); }, [simulationSlotIds]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.CUSTOM_GROUPS, JSON.stringify(customGroups)); }, [customGroups]);
  useEffect(() => { if(activeSlot !== null) localStorage.setItem(STORAGE_KEYS.ACTIVE_SLOT, activeSlot.toString()); }, [activeSlot]);

  // --- AUTO BACKUP LOGIC ---
  useEffect(() => {
      const timer = setInterval(() => {
          const now = Date.now();
          const thirtyMins = 30 * 60 * 1000;
          
          if (currentUser && hasUnsavedChanges.current && (now - lastBackupTime.current > thirtyMins)) {
              // Trigger Auto Backup
              const fullData = {
                  version: 'v19',
                  timestamp: new Date().toISOString(),
                  ingredients, recipes, logicRatios, logicMasters, ingredientSlots, recipeSlots,
                  simulationSlots, historyPoints, customGroups, simulationState, profiles,
                  slotIds, recipeSlotIds, simulationSlotIds, overheadItems
              };
              fb.saveCloudSlot(currentUser.uid, 'auto-backup', 'AUTO BACKUP', fullData, true)
                .then(() => {
                    console.log("Auto-backup successful");
                    lastBackupTime.current = now;
                    hasUnsavedChanges.current = false;
                })
                .catch(err => console.error("Auto-backup failed", err));
          }
      }, 60000); // Check every minute

      return () => clearInterval(timer);
  }, [currentUser, ingredients, recipes, logicRatios]);

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // ... (Logic helpers - Unchanged) ...
  const calculateImpacts = (updatedItem: Ingredient, currentIngredients: Ingredient[], ratios: {[key:string]: number}, masters: {[key:string]: string}) => {
     const normName = normalizeName(updatedItem.name);
     const groupItems = currentIngredients.filter(i => normalizeName(i.name) === normName);
     if (groupItems.length < 2) return [];

     let masterId = masters[normName];
     if (!masterId) {
         const potentialMaster = groupItems.find(i => ['kg','l','liter'].includes(i.unit.toLowerCase()));
         masterId = potentialMaster ? potentialMaster.id : groupItems[0].id;
     }

     const impacts: any[] = [];
     if (updatedItem.id === masterId) {
        groupItems.forEach(child => {
            if (child.id === masterId) return;
            const ratio = ratios[child.id];
            if (ratio && ratio > 0) {
                const newPrice = updatedItem.pricePerUnit / ratio;
                if (Math.abs(newPrice - child.pricePerUnit) > 1) {
                    impacts.push({ variant: child, oldPrice: child.pricePerUnit, newPrice: newPrice, ratio: ratio });
                }
            }
        });
     } else {
         const ratio = ratios[updatedItem.id];
         if (ratio && ratio > 0) {
             const master = groupItems.find(i => i.id === masterId);
             if (master) {
                 const newMasterPrice = updatedItem.pricePerUnit * ratio;
                 if (Math.abs(newMasterPrice - master.pricePerUnit) > 1) {
                      impacts.push({ variant: master, oldPrice: master.pricePerUnit, newPrice: newMasterPrice, ratio: ratio });
                 }
             }
         }
     }
     return impacts;
  };

  const handleUnlinkLogic = (id: string) => {
      setLogicRatios(prev => { const next = {...prev}; delete next[id]; return next; });
      notify("Hubungan logika dihapus.");
  };
  const handleSetMaster = (groupKey: string, masterId: string) => { setLogicMasters(prev => ({...prev, [groupKey]: masterId})); notify("Master harga diubah."); };
  const handleUpdateRatio = (id: string, newRatio: number) => { setLogicRatios(prev => ({...prev, [id]: newRatio})); };

  const deleteAndRenumberSlot = (slotsObj: any, idList: number[], idToDelete: number) => {
      const sortedKeys = Object.keys(slotsObj).map(Number).sort((a,b)=>a-b);
      const remainingKeys = sortedKeys.filter(k => k !== idToDelete);
      const newSlotsObj: any = {};
      const newIdList: number[] = [];
      remainingKeys.forEach((oldKey, index) => { const newId = index + 1; newSlotsObj[newId] = slotsObj[oldKey]; newIdList.push(newId); });
      return { newSlotsObj, newIdList };
  };

  // ... (Slot Handlers - Unchanged) ...
  const handleSaveToSlot = (slotId: number) => {
    if (ingredients.length === 0) { notify("Database kosong!"); return; }
    setIngredientSlots((prev: any) => ({ ...prev, [slotId]: { name: getMonthYearName().toUpperCase(), date: new Date().toISOString(), data: JSON.parse(JSON.stringify(ingredients)) } }));
    setActiveSlot(slotId);
    notify(`Database bahan disimpan ke Slot ${slotId}`);
  };
  const handleLoadFromSlot = (slotId: number) => {
    const slotData = ingredientSlots[slotId];
    if (!slotData) { notify(`Slot ${slotId} kosong.`); return; }
    let targetData: Ingredient[] = [];
    if (Array.isArray(slotData)) targetData = slotData;
    else if (slotData && typeof slotData === 'object') { if (Array.isArray(slotData.data)) targetData = slotData.data; else if (Array.isArray(slotData.ingredients)) targetData = slotData.ingredients; }
    if (!targetData || targetData.length === 0) { notify(`Data rusak.`); return; }
    setIngredients(JSON.parse(JSON.stringify(targetData)));
    setActiveSlot(slotId);
    notify(`Database bahan dimuat dari Slot ${slotId}`);
  };
  const handleDeleteSlot = (id: number) => {
      const { newSlotsObj, newIdList } = deleteAndRenumberSlot(ingredientSlots, slotIds, id);
      setIngredientSlots(newSlotsObj);
      setSlotIds(newIdList);
      if(activeSlot === id) setActiveSlot(null);
      notify(`Slot bahan ${id} dihapus. Urutan slot diperbarui.`);
  };
  const handleUpdateSlotDate = (slotId: number, newDate: string, type: 'ingredient' | 'recipe' | 'simulation') => {
      if(type === 'simulation') {
          setSimulationSlots((prev:any) => ({...prev, [slotId]: {...prev[slotId], date: newDate}}));
      } else {
          const setter = type === 'ingredient' ? setIngredientSlots : setRecipeSlots;
          setter((prev: any) => { const current = prev[slotId]; if(!current) return prev; const updated = Array.isArray(current) ? { name: 'Legacy Slot', date: newDate, data: current } : { ...current, date: newDate }; return { ...prev, [slotId]: updated }; });
      }
      notify(`Tanggal Slot diperbarui.`);
  };
  const handleSaveRecipeSlot = (slotId: number) => {
    if (recipes.length === 0) { notify("Data resep kosong!"); return; }
    setRecipeSlots((prev: any) => ({ ...prev, [slotId]: { name: getMonthYearName().toUpperCase(), date: new Date().toISOString(), data: JSON.parse(JSON.stringify(recipes)) } }));
    notify(`Data resep disimpan ke Slot ${slotId}`);
  };
  const handleLoadRecipeSlot = (slotId: number) => {
    const slotData = recipeSlots[slotId];
    if (!slotData) { notify(`Slot Resep ${slotId} kosong.`); return; }
    const targetData = Array.isArray(slotData) ? slotData : slotData.data;
    setRecipes(JSON.parse(JSON.stringify(targetData)));
    notify(`Data resep dimuat dari Slot ${slotId}`);
  };
  const handleDeleteRecipeSlot = (id: number) => {
      const { newSlotsObj, newIdList } = deleteAndRenumberSlot(recipeSlots, recipeSlotIds, id);
      setRecipeSlots(newSlotsObj);
      setRecipeSlotIds(newIdList);
      notify(`Slot resep ${id} dihapus. Urutan slot diperbarui.`);
  };
  
  const handleSaveSimulationSlot = (slotId: number) => {
      if (simulationState.plan.length === 0) { notify("Rencana simulasi kosong!"); return; }
      setSimulationSlots((prev: any) => ({ ...prev, [slotId]: { 
          name: `SIMULASI ${slotId}`, 
          date: new Date().toISOString(), 
          plan: simulationState.plan, 
          prices: simulationState.prices,
          overheads: overheadItems 
      } }));
      notify(`Simulasi disimpan ke Slot ${slotId}`);
  };
  const handleLoadSimulationSlot = (slotId: number) => {
      const slot = simulationSlots[slotId];
      if(!slot) { notify("Slot kosong"); return; }
      setSimulationState({ plan: slot.plan || [], prices: slot.prices || {} });
      if(slot.overheads) setOverheadItems(slot.overheads);
      notify(`Simulasi dari Slot ${slotId} dimuat.`);
  };
  const handleDeleteSimulationSlot = (id: number) => {
      const { newSlotsObj, newIdList } = deleteAndRenumberSlot(simulationSlots, simulationSlotIds, id);
      setSimulationSlots(newSlotsObj);
      setSimulationSlotIds(newIdList);
      notify(`Slot simulasi ${id} dihapus. Urutan slot diperbarui.`);
  };
  const handleAddSlot = (type: 'ingredient' | 'recipe' | 'simulation') => {
      if (type === 'ingredient') { const newId = (slotIds.length > 0 ? Math.max(...slotIds) : 0) + 1; setSlotIds([...slotIds, newId]); } 
      else if (type === 'recipe') { const newId = (recipeSlotIds.length > 0 ? Math.max(...recipeSlotIds) : 0) + 1; setRecipeSlotIds([...recipeSlotIds, newId]); } 
      else { const newId = (simulationSlotIds.length > 0 ? Math.max(...simulationSlotIds) : 0) + 1; setSimulationSlotIds([...simulationSlotIds, newId]); }
  };

  const handleOpenAddIngredient = () => { setIngredientModal({ isOpen: true, mode: 'add' }); };
  const handleOpenEditIngredient = (ing: Ingredient) => { setIngredientModal({ isOpen: true, mode: 'edit', data: ing }); };
  const handleSaveIngredientModal = (data: { name: string, unit: string, price: number }) => {
    if (ingredientModal.mode === 'add') {
        setIngredients(prev => [...prev, { id: crypto.randomUUID(), name: data.name, unit: data.unit, pricePerUnit: data.price, lastPrice: data.price, lastUpdated: new Date().toISOString() }]);
        notify("Bahan baru ditambahkan");
    } else if (ingredientModal.mode === 'edit' && ingredientModal.data) {
        const updatedItem = { ...ingredientModal.data, name: data.name, unit: data.unit, pricePerUnit: data.price, lastUpdated: new Date().toISOString() };
        const impacts = calculateImpacts(updatedItem, ingredients, logicRatios, logicMasters);
        if (impacts.length > 0) {
            setImpactModal({ isOpen: true, sourceItem: updatedItem, impacts: impacts, pendingUpdate: updatedItem });
        } else {
            setIngredients(prev => prev.map(i => i.id === updatedItem.id ? updatedItem : i));
            notify("Bahan berhasil diupdate");
        }
    }
  };
  const handleConfirmImpactSync = () => {
    if (!impactModal.pendingUpdate) return;
    const updates = new Map();
    updates.set(impactModal.pendingUpdate.id, impactModal.pendingUpdate);
    impactModal.impacts.forEach(imp => { updates.set(imp.variant.id, { ...imp.variant, pricePerUnit: imp.newPrice, lastUpdated: new Date().toISOString() }); });
    setIngredients(prev => prev.map(i => updates.has(i.id) ? updates.get(i.id) : i));
    setImpactModal({ isOpen: false, sourceItem: null, impacts: [], pendingUpdate: null });
    notify(`Harga utama & ${impactModal.impacts.length} harga terkait berhasil diupdate!`);
  };
  const handleConfirmNewLogic = () => {
    if (!impactModal.pendingUpdate || !impactModal.sourceItem) return;
    setIngredients(prev => prev.map(i => i.id === impactModal.pendingUpdate!.id ? impactModal.pendingUpdate! : i));
    const newRatios = { ...logicRatios };
    const editedItem = impactModal.pendingUpdate!;
    impactModal.impacts.forEach(imp => {
        if (editedItem.id === imp.master.id) {
             if (imp.variant.pricePerUnit > 0) {
                 let newRatio = editedItem.pricePerUnit / imp.variant.pricePerUnit;
                 newRatio = parseFloat(newRatio.toFixed(2));
                 newRatios[imp.variant.id] = newRatio;
             }
        } else {
            if (editedItem.pricePerUnit > 0) {
                let newRatio = imp.master.pricePerUnit / editedItem.pricePerUnit;
                 newRatio = parseFloat(newRatio.toFixed(2));
                 newRatios[editedItem.id] = newRatio;
            }
        }
    });
    setLogicRatios(newRatios);
    setImpactModal({ isOpen: false, sourceItem: null, impacts: [], pendingUpdate: null });
    notify("Harga disimpan & Logika/Rumus baru otomatis diperbarui!");
  };
  const handleDeleteIngredient = (ing: Ingredient) => { setIngredients(prev => prev.filter(i => i.id !== ing.id)); notify("Bahan dihapus."); };
  
  // ... (Process Parsers - Unchanged) ...
  const handleProcessShopping = async () => {
    if(!shoppingText.trim()) return;
    setProcessState({ active: true, type: 'SHOPPING', progress: 10 });
    try {
      const interval = setInterval(() => { setProcessState(prev => ({ ...prev, progress: Math.min(prev.progress + 10, 90) })); }, 500);
      const result = await parseShoppingText(shoppingText);
      clearInterval(interval);
      setProcessState({ active: false, type: 'SHOPPING', progress: 100 });
      if(result && result.shoppingEvents && result.shoppingEvents.length > 0) {
         const items = result.shoppingEvents.flatMap((evt: any) => evt.ingredients.map((ing: any) => ({ ...ing, tempId: Math.random().toString(36).substr(2, 9), date: evt.date })));
         setParsedShopping(items);
      } else { notify("Gagal menganalisa atau tidak ada data belanja."); }
    } catch (e) { setProcessState({ active: false, type: '', progress: 0 }); notify("Error processing shopping list."); }
  };
  const handleProcessRecipe = async (type: string, text: string, _unused?: any) => {
      setProcessState({ active: true, type: 'RECIPE', progress: 20 });
      const interval = setInterval(() => { setProcessState(prev => ({ ...prev, progress: Math.min(prev.progress + 15, 85) })); }, 400);
      const result = await parseRecipeText(text);
      clearInterval(interval);
      setProcessState({ active: false, type: 'RECIPE', progress: 100 });
      if(result) { setHubData((prev: any) => ({ ...prev, parsedRecipe: result })); } else { notify("Gagal menganalisa resep."); }
  };
  const handleSaveShoppingItems = () => {
     if(!parsedShopping) return;
     const nextIngredients = [...ingredients];
     let directUpdates = 0; let newCount = 0; let linkedUpdates = 0;
     const updateLocal = (id: string, updates: Partial<Ingredient>) => { const idx = nextIngredients.findIndex(i => i.id === id); if (idx !== -1) { nextIngredients[idx] = { ...nextIngredients[idx], ...updates }; } return nextIngredients[idx]; };
     parsedShopping.forEach((item: any) => {
        const cleanName = item.name.trim(); const cleanUnit = item.unit.trim(); const currentPricePerUnit = item.price / item.amount;
        let matchIndex = -1;
        if (item.ingredientId && item.ingredientId !== 'new') { matchIndex = nextIngredients.findIndex((i: Ingredient) => i.id === item.ingredientId); }
        if (matchIndex === -1) { matchIndex = nextIngredients.findIndex((i: Ingredient) => i.name.toLowerCase().trim() === cleanName.toLowerCase() && i.unit.toLowerCase().trim() === cleanUnit.toLowerCase()); }
        let updatedItem: Ingredient;
        if (matchIndex > -1) {
            const existing = nextIngredients[matchIndex];
            updatedItem = { ...existing, pricePerUnit: currentPricePerUnit, lastPrice: item.price, lastUpdated: new Date().toISOString() };
            nextIngredients[matchIndex] = updatedItem; directUpdates++;
        } else {
            updatedItem = { id: crypto.randomUUID(), name: cleanName, unit: cleanUnit, pricePerUnit: currentPricePerUnit, lastPrice: item.price, lastUpdated: new Date().toISOString() };
            nextIngredients.push(updatedItem); newCount++;
        }
        const impacts = calculateImpacts(updatedItem, nextIngredients, logicRatios, logicMasters);
        impacts.forEach(imp => { updateLocal(imp.variant.id, { pricePerUnit: imp.newPrice, lastUpdated: new Date().toISOString() }); linkedUpdates++; });
     });
     setIngredients(nextIngredients); setParsedShopping(null); setShoppingText('');
     let msg = `Selesai! ${newCount} item baru, ${directUpdates} diupdate.`; if (linkedUpdates > 0) { msg += ` + ${linkedUpdates} harga terkait disesuaikan otomatis.`; } notify(msg);
  };

  const handleBackup = () => {
      setBackupModalOpen(true);
  };

  const handleConfirmBackup = (dataToBackup: any) => {
      const blob = new Blob([JSON.stringify(dataToBackup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); 
      a.href = url; 
      a.download = `warungcost-backup-${new Date().toISOString().split('T')[0]}.json`; 
      a.click(); 
      notify("File backup berhasil diunduh.");
      setBackupModalOpen(false);
  };

  const handleRestore = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json';
      input.onchange = (e: any) => {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (evt) => {
              try {
                  const result = evt.target?.result;
                  if (typeof result !== 'string') throw new Error("Invalid file content");
                  const data: any = JSON.parse(result as string);
                  processRestoreData(data);
              } catch(err) { notify("File backup tidak valid."); }
          };
          reader.readAsText(file);
      };
      input.click();
  };

  const processRestoreData = (data: any) => {
        // Stats Calculation
        const stats = {
            ingredients: { total: data.ingredients?.length || 0, new: 0, conflict: 0 },
            recipes: { total: data.recipes?.length || 0, new: 0, conflict: 0 },
            logic: { count: Object.keys(data.logicRatios || {}).length },
            history: { count: data.historyPoints?.length || 0 },
            slots: { 
                ing: Object.keys(data.ingredientSlots || {}).length,
                rec: Object.keys(data.recipeSlots || {}).length,
                sim: Object.keys(data.simulationSlots || {}).length
            },
            plan: { active: data.simulationState?.plan?.length || 0 }
        };

        if (data.ingredients) {
            data.ingredients.forEach((newItem: Ingredient) => {
                if (ingredients.some(curr => curr.id === newItem.id)) stats.ingredients.conflict++;
                else stats.ingredients.new++;
            });
        }
        if (data.recipes) {
            data.recipes.forEach((newItem: Recipe) => {
                if (recipes.some(curr => curr.id === newItem.id)) stats.recipes.conflict++;
                else stats.recipes.new++;
            });
        }

        setRestoreStaging({ data, stats });
  }

  // Called from RestoreConflictModal - FULL REPLACEMENT with merged data
  const handleRestoreMerge = (mergedData: any) => {
      const { ingredients: finalIngredients, recipes: finalRecipes, logicRatios: finalLogic, rawBackup } = mergedData;
      const report = { ingredients: { added: 0, updated: 0 }, recipes: { added: 0, updated: 0 }, system: [] as string[] };

      const ingDiff = finalIngredients.length - ingredients.length;
      if (ingDiff > 0) report.ingredients.added = ingDiff;
      
      const recDiff = finalRecipes.length - recipes.length;
      if (recDiff > 0) report.recipes.added = recDiff;

      setIngredients(finalIngredients);
      setRecipes(finalRecipes);
      setLogicRatios(finalLogic);
      
      if (rawBackup.logicMasters) setLogicMasters(prev => ({...prev, ...rawBackup.logicMasters}));
      report.system.push("Logika & Pengaturan diupdate sesuai pilihan.");

      if (rawBackup.historyPoints) {
          setHistoryPoints(prev => {
              const newPoints = rawBackup.historyPoints.filter((p: HistoryPoint) => !prev.some(x => x.id === p.id));
              if(newPoints.length > 0) report.system.push(`${newPoints.length} Histori baru ditambahkan.`);
              return [...prev, ...newPoints];
          });
      }
      if (rawBackup.customGroups) {
          setCustomGroups(prev => Array.from(new Set([...prev, ...rawBackup.customGroups])));
      }
      if (rawBackup.ingredientSlots) {
          setIngredientSlots((prev: any) => {
              const next = { ...prev };
              Object.keys(rawBackup.ingredientSlots).forEach(key => { if (!next[key]) next[key] = rawBackup.ingredientSlots[key]; });
              return next;
          });
      }
      if (rawBackup.recipeSlots) {
          setRecipeSlots((prev: any) => {
              const next = { ...prev };
              Object.keys(rawBackup.recipeSlots).forEach(key => { if (!next[key]) next[key] = rawBackup.recipeSlots[key]; });
              return next;
          });
      }

      setRestoreReport(report);
      setConflictData(null); 
  };

  const executeRestore = (strategy: 'merge_keep_current' | 'merge_overwrite' | 'replace_all') => {
      if (!restoreStaging) return;
      const backup = restoreStaging.data;

      if (strategy === 'replace_all') {
          setIngredients(backup.ingredients || []);
          setRecipes(backup.recipes || []);
          setLogicRatios(backup.logicRatios || {});
          setLogicMasters(backup.logicMasters || {});
          setHistoryPoints(backup.historyPoints || []);
          setCustomGroups(backup.customGroups || []);
          setIngredientSlots(backup.ingredientSlots || {});
          setRecipeSlots(backup.recipeSlots || {});
          setSimulationSlots(backup.simulationSlots || {});
          setSimulationState(backup.simulationState || {plan: [], prices: {}});
          setOverheadItems(backup.overheadItems || []);
          if(backup.slotIds) setSlotIds(backup.slotIds);
          if(backup.recipeSlotIds) setRecipeSlotIds(backup.recipeSlotIds);
          if(backup.simulationSlotIds) setSimulationSlotIds(backup.simulationSlotIds);
          if(backup.profiles) setProfiles(backup.profiles);
          
          setRestoreReport({
             ingredients: { added: (backup.ingredients?.length || 0), updated: 0 },
             recipes: { added: (backup.recipes?.length || 0), updated: 0 },
             system: ['System Reset & Full Restore performed.']
          });
      } else {
          // MERGE STRATEGIES
          const ingMap = new Map(ingredients.map(i => [i.id, i]));
          (backup.ingredients || []).forEach((bIng: Ingredient) => {
              if (ingMap.has(bIng.id)) {
                  if (strategy === 'merge_overwrite') {
                      ingMap.set(bIng.id, bIng);
                  }
              } else {
                  ingMap.set(bIng.id, bIng);
              }
          });
          const finalIngredients = Array.from(ingMap.values());

          const recMap = new Map(recipes.map(r => [r.id, r]));
          (backup.recipes || []).forEach((bRec: Recipe) => {
              if (recMap.has(bRec.id)) {
                  if (strategy === 'merge_overwrite') {
                      recMap.set(bRec.id, bRec);
                  }
              } else {
                  recMap.set(bRec.id, bRec);
              }
          });
          const finalRecipes = Array.from(recMap.values());

          const finalLogic = { ...logicRatios };
          const backupLogic = backup.logicRatios || {};
          Object.keys(backupLogic).forEach(key => {
              if (finalLogic[key] !== undefined) {
                  if (strategy === 'merge_overwrite') {
                      finalLogic[key] = backupLogic[key];
                  }
              } else {
                  finalLogic[key] = backupLogic[key];
              }
          });

          handleRestoreMerge({
              ingredients: finalIngredients,
              recipes: finalRecipes,
              logicRatios: finalLogic,
              rawBackup: backup
          });
      }
      setRestoreStaging(null);
  };

  const handleResetData = () => {
      if (window.confirm("PERINGATAN: Apakah Anda yakin ingin MENGHAPUS SEMUA DATA? Tindakan ini tidak dapat dibatalkan.")) {
          setIngredients(DEFAULT_INGREDIENTS); setRecipes(DEFAULT_RECIPES); setProfiles(DEFAULT_PROFILES); setIngredientSlots({}); setRecipeSlots({}); setSimulationSlots({});
          setSimulationState({plan: [], prices: {}}); setHistoryPoints([{id: 'init', recipeSource: 'current', ingredientSource: 'current'}]); setLogicRatios({}); setLogicMasters({});
          setSlotIds([1, 2, 3, 4, 5]); setRecipeSlotIds([1, 2, 3, 4, 5]); setSimulationSlotIds([1, 2, 3]); setCustomGroups([]); setOverheadItems([]);
          localStorage.clear(); notify("Semua data berhasil dibersihkan (Reset Factory).");
      }
  };

  const handleCopyRecipe = (recipe: Recipe) => {
      const ingList = recipe.items.map((item, i) => {
          const ing = ingredients.find(ing => ing.id === item.ingredientId);
          const name = ing ? ing.name : (item.name || 'Unknown');
          const unit = ing ? ing.unit : (item.unit || '');
          return `${i+1}. ${name}: ${item.amount} ${unit}`;
      }).join('\n');
      const text: string = `RESEP: ${recipe.name.toUpperCase()}\n---------------------------\nHarga Jual: Rp ${recipe.sellingPrice.toLocaleString()}\nPorsi: ${recipe.basePortion}\n\nBAHAN-BAHAN:\n${ingList}\n\nINSTRUKSI:\n${recipe.instructions}\n---------------------------\nGenerated by WarungCost`.trim();
      navigator.clipboard.writeText(text).then(() => { notify("Resep disalin ke Clipboard!"); });
  };

  // ... (Data preparation memos omitted for brevity) ...
  const availableLetters = useMemo(() => {
      const letters = new Set(ingredients.map(i => i.name.trim().charAt(0).toUpperCase()));
      const validLetters = Array.from(letters).filter(l => /[A-Z]/.test(l)).sort();
      return ['ALL', ...validLetters];
  }, [ingredients]);
  
  const processedIngredients = useMemo(() => {
      let filtered: Ingredient[] = [...ingredients];
      filtered.sort((a,b) => a.name.localeCompare(b.name));
      if (searchTerm) { filtered = filtered.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase())); } 
      else if (activeLetter !== 'ALL') { filtered = filtered.filter(i => i.name.toUpperCase().startsWith(activeLetter)); }
      const groups: {[key: string]: Ingredient[]} = {};
      if (ingredientViewMode === 'map') {
         filtered.forEach((i: Ingredient) => { const key = normalizeName(i.name).toUpperCase(); if(!groups[key]) groups[key] = []; groups[key].push(i); });
      }
      return { list: filtered, groups };
  }, [ingredients, activeLetter, searchTerm, ingredientViewMode]);

  const recipeGroups: string[] = useMemo(() => {
     const s = new Set<string>(customGroups);
     recipes.forEach(r => { if(r.group) { s.add(r.group); } });
     return Array.from(s).sort();
  }, [recipes, customGroups]);

  const displayedRecipes = useMemo(() => {
      if(activeRecipeGroup === 'ALL') return recipes;
      return recipes.filter(r => r.group === activeRecipeGroup || r.group?.startsWith(activeRecipeGroup + '/'));
  }, [recipes, activeRecipeGroup]);

  const handleSaveRecipeGroup = (groupName: string, selectedIds: string[]) => {
      setCustomGroups(prev => { const newSet = new Set(prev); newSet.add(groupName); return Array.from(newSet); });
      const nextRecipes = recipes.map(r => {
          if (selectedIds.includes(r.id)) { return { ...r, group: groupName }; }
          if (r.group === groupName && !selectedIds.includes(r.id)) { return { ...r, group: undefined }; }
          return r;
      });
      setRecipes(nextRecipes); notify(`Grup "${groupName}" berhasil disimpan!`);
  };

  const handleDeleteRecipeGroup = (groupName: string) => {
      setCustomGroups(prev => prev.filter(g => g !== groupName));
      const nextRecipes = recipes.map(r => { if (r.group === groupName) return { ...r, group: undefined }; return r; });
      setRecipes(nextRecipes); setActiveRecipeGroup('ALL'); notify(`Grup "${groupName}" dihapus.`);
  };

  const groupedRecipes = useMemo(() => {
      if (recipeViewMode !== 'compact') {
          return Object.entries(displayedRecipes.reduce((acc, r) => {
              const g = r.group || 'LAINNYA'; if (!acc[g]) acc[g] = []; acc[g].push(r); return acc;
          }, {} as {[key:string]: Recipe[]})).sort((a,b) => a[0].localeCompare(b[0]));
      }
      return [];
  }, [displayedRecipes, recipeViewMode]);

  const treeRecipes = useMemo(() => {
      if (recipeViewMode === 'compact') { return getNestedGroups(displayedRecipes); }
      return null;
  }, [displayedRecipes, recipeViewMode]);

  return (
    <div className="bg-[#0d0f1a] min-h-screen text-gray-300 font-sans selection:bg-orange-500/30 selection:text-orange-200 flex flex-col md:flex-row overflow-hidden">
        {notification && (
            <div className="fixed top-5 right-5 z-[9999] bg-green-500 text-white px-6 py-3 rounded-xl shadow-2xl font-black italic uppercase tracking-wider animate-in slide-in-from-top-5 fade-in duration-300">
               {notification}
            </div>
        )}
        
        <Navigation 
           activeTab={activeTab} 
           setActiveTab={setActiveTab} 
           onBackup={handleBackup} 
           onRestore={handleRestore}
           onReset={handleResetData}
        />
        
        <GlobalFloatingProgress processState={processState} />
        
        <main className="flex-1 h-screen overflow-y-auto custom-scrollbar p-5 md:p-10 pb-28 md:pb-10 relative">
            <div className="absolute top-0 right-0 w-1/2 h-screen bg-orange-500/[0.012] pointer-events-none blur-[100px]"></div>

            {/* CLOUD TAB */}
            {activeTab === 'cloud' && (
                <CloudSyncPage 
                    user={currentUser}
                    onLogin={fb.loginWithGoogle}
                    onLogout={fb.logout}
                    fullData={{
                        version: 'v19',
                        timestamp: new Date().toISOString(),
                        ingredients, recipes, logicRatios, logicMasters, ingredientSlots, recipeSlots,
                        simulationSlots, historyPoints, customGroups, simulationState, profiles,
                        slotIds, recipeSlotIds, simulationSlotIds, overheadItems
                    }}
                    onRestore={processRestoreData}
                    notify={notify}
                />
            )}

            {/* ... (Previous tabs content remains same) ... */}
            {activeTab === 'input' && (
                <div className="max-w-[1800px] mx-auto animate-in slide-in-from-bottom-5 fade-in">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                        <div>
                            <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">INPUT BELANJA</h2>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">AUTO-DETECT PRICE</p>
                        </div>
                    </div>
                    {/* ... (Rest of Input Tab) ... */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* LEFT COLUMN: INPUT */}
                        <div className="bg-[#0d0f1a] p-6 rounded-3xl border border-white/5 shadow-xl flex flex-col h-fit">
                            <div className="flex justify-between items-center mb-4">
                                <h4 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest">INPUT CATATAN BELANJA</h4>
                            </div>
                            <textarea 
                                className="w-full bg-transparent text-gray-300 text-sm font-medium outline-none resize-none placeholder:text-gray-700 min-h-[300px]"
                                placeholder="Paste catatan belanja dari WA atau text lain disini...&#10;Contoh:&#10;Pasar 20/10/2023&#10;Ayam 1kg 35000&#10;Bawang merah 1/4kg 12000"
                                value={shoppingText}
                                onChange={(e) => setShoppingText(e.target.value)}
                            />
                            <div className="mt-4 pt-4 border-t border-white/5 flex justify-end">
                                <button 
                                    onClick={handleProcessShopping}
                                    disabled={!shoppingText || processState.active}
                                    className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
                                >
                                    {processState.active ? <Loader2 className="animate-spin" size={14}/> : <Sparkles size={14}/>}
                                    ANALISA DATA
                                </button>
                            </div>
                        </div>

                        {/* RIGHT COLUMN: RESULTS */}
                        <div className="bg-[#0d0f1a] p-6 rounded-3xl border border-white/5 shadow-xl h-[600px] flex flex-col relative overflow-hidden">
                           {!parsedShopping || parsedShopping.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-gray-700 opacity-50">
                                   <ClipboardList size={48} className="mb-4 stroke-1"/>
                                   <p className="text-[10px] font-black uppercase italic tracking-widest">HASIL ANALISA AKAN MUNCUL DISINI</p>
                                </div>
                           ) : (
                                <div className="flex flex-col h-full animate-in slide-in-from-bottom-4 fade-in">
                                    <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-4">
                                        <h4 className="text-[11px] font-black italic uppercase text-gray-400 tracking-widest">HASIL DETEKSI ({parsedShopping.length} ITEM)</h4>
                                        <button onClick={() => setParsedShopping(null)} className="text-red-500 hover:text-red-400 text-[10px] font-bold uppercase">RESET</button>
                                    </div>
                                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2">
                                        {parsedShopping.map((item: any, idx: number) => (
                                            <IngredientPreviewCard 
                                                key={item.tempId || idx}
                                                index={idx}
                                                item={item}
                                                ingredients={ingredients}
                                                onUpdate={(updates: any) => {
                                                    const newData = [...parsedShopping];
                                                    newData[idx] = { ...newData[idx], ...updates };
                                                    setParsedShopping(newData);
                                                }}
                                                onRemove={() => {
                                                    const newData = parsedShopping.filter((_:any, i:number) => i !== idx);
                                                    setParsedShopping(newData);
                                                }}
                                                onLinkToDb={(dbItem: any) => {
                                                    const newData = [...parsedShopping];
                                                    newData[idx] = { ...newData[idx], ingredientId: dbItem.id, unit: dbItem.unit }; 
                                                    setParsedShopping(newData);
                                                }}
                                            />
                                        ))}
                                    </div>
                                    <div className="pt-4 border-t border-white/5 mt-2">
                                        <button 
                                            onClick={handleSaveShoppingItems}
                                            className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl font-black uppercase italic text-[11px] shadow-lg flex items-center justify-center gap-2 transition-all"
                                        >
                                            <Save size={16}/> SIMPAN KE DATABASE
                                        </button>
                                    </div>
                                </div>
                           )}
                        </div>
                    </div>
                </div>
            )}
            
            {activeTab === 'ingredients' && (
                 <div className="w-full max-w-[95%] mx-auto animate-in fade-in relative z-10 pb-20">
                    {/* ... (Previous Ingredients Code - Unchanged) ... */}
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                            <div>
                                <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">DATABASE BAHAN</h2>
                                <div className="flex items-center gap-2 mt-1.5 ml-0.5">
                                    <span className="bg-orange-500/10 text-orange-500 text-[9px] font-black px-2 py-0.5 rounded border border-orange-500/20">{ingredients.length} ITEM</span>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">MASTER DATA</p>
                                </div>
                            </div>
                        </div>
                        {/* Search Bar & Manual Add */}
                        <div className="flex gap-2 w-full md:w-auto">
                            <div className="bg-[#161826] px-3 py-2 rounded-xl border border-white/5 flex items-center gap-2 flex-1 md:w-64">
                                <Search size={14} className="text-gray-500"/>
                                <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="CARI BAHAN..." className="bg-transparent outline-none text-[11px] font-bold text-white uppercase placeholder:text-gray-600 w-full" />
                            </div>
                            <button onClick={handleOpenAddIngredient} className="bg-orange-500 hover:bg-orange-600 text-white px-3 rounded-xl flex items-center gap-1 font-black uppercase text-[10px] transition-all shadow-lg shrink-0">
                                <Plus size={14}/> BARU
                            </button>
                            
                            <div className="flex bg-[#161826] rounded-xl border border-white/5 p-1 gap-1">
                                <button 
                                    onClick={() => setShowLogicMode(!showLogicMode)} 
                                    className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-black uppercase text-[9px] transition-all border ${showLogicMode ? 'bg-blue-600 text-white border-blue-500' : 'text-gray-500 border-transparent hover:text-white'}`}
                                >
                                    <Network size={14}/> LOGIKA
                                </button>
                                <div className="w-px bg-white/10 mx-1"></div>
                                <button onClick={() => setIngredientViewMode('grid')} className={`p-2 rounded-lg transition-all ${ingredientViewMode === 'grid' ? 'bg-orange-500 text-white' : 'text-gray-500 hover:text-white'}`}><LayoutGrid size={16} /></button>
                                <button onClick={() => setIngredientViewMode('map')} className={`p-2 rounded-lg transition-all ${ingredientViewMode === 'map' ? 'bg-orange-500 text-white' : 'text-gray-500 hover:text-white'}`}><Filter size={16} /></button>
                            </div>
                        </div>
                    </div>

                    {/* ALPHABET FILTER */}
                    <div className="mb-4 overflow-x-auto custom-scrollbar pb-2">
                        <div className="flex gap-2">
                            {availableLetters.map(letter => (
                                <button 
                                    key={letter}
                                    onClick={() => setActiveLetter(letter)}
                                    className={`
                                        w-8 h-8 flex items-center justify-center rounded-lg text-[10px] font-black transition-all shrink-0
                                        ${activeLetter === letter 
                                            ? 'bg-orange-500 text-white shadow-lg' 
                                            : 'bg-[#161826] text-gray-500 hover:text-white hover:bg-white/10'}
                                    `}
                                >
                                    {letter}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* SLOT MANAGEMENT */}
                    <div className="mb-6 overflow-x-auto custom-scrollbar pb-2">
                        <div className="flex gap-2">
                            {slotIds.map(slotId => (
                                <SlotCard 
                                    key={slotId}
                                    id={slotId}
                                    data={ingredientSlots[slotId]}
                                    isActive={activeSlot === slotId}
                                    onLoad={() => handleLoadFromSlot(slotId)}
                                    onSave={() => handleSaveToSlot(slotId)}
                                    onDelete={() => handleDeleteSlot(slotId)}
                                    onDateChange={(date) => handleUpdateSlotDate(slotId, date, 'ingredient')}
                                />
                            ))}
                            <button onClick={() => handleAddSlot('ingredient')} className="min-w-[40px] bg-[#161826] border border-dashed border-white/10 rounded-xl flex items-center justify-center text-gray-600 hover:text-orange-500 hover:border-orange-500/30 transition-all shrink-0"><Plus size={16} /></button>
                        </div>
                    </div>

                    {/* LIST CONTENT - ALPHABETICAL SECTIONS */}
                    <div className="space-y-8 pb-20">
                    {(activeLetter === 'ALL' ? availableLetters.filter(l => l !== 'ALL') : [activeLetter]).map(letter => {
                        const letterItems = processedIngredients.list.filter(i => i.name.trim().toUpperCase().startsWith(letter));
                        if(letterItems.length === 0) return null;

                        return (
                            <div key={letter} className="animate-in fade-in">
                                <div className="flex items-center gap-4 mb-4">
                                    <h3 className="text-4xl font-black text-white/5 italic">{letter}</h3>
                                    <div className="h-px bg-white/5 flex-1"></div>
                                </div>

                                <div className={`${ingredientViewMode === 'grid' ? 'grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3' : 'columns-1 md:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4'}`}>
                                   {/* ... (Existing Ingredient Rendering) ... */}
                                   {showLogicMode ? (
                                       (Object.values(letterItems.reduce((acc, item: Ingredient) => {
                                           const key = normalizeName(item.name);
                                           if(!acc[key]) acc[key] = [];
                                           acc[key].push(item);
                                           return acc;
                                       }, {} as {[key:string]: Ingredient[]})) as Ingredient[][]).map((group, gIdx) => {
                                            const masterId = logicMasters[normalizeName(group[0].name)];
                                            let master = group.find(i => i.id === masterId);
                                            if(!master && group.length > 0) master = group[0]; 
                                            if(!master) return null;
                                            const variants = group.filter(i => i.id !== master!.id);

                                            return (
                                                <div key={gIdx} className={`bg-[#0d0f1a] border rounded-2xl p-4 relative group/container break-inside-avoid transition-all ${group.length > 1 ? 'border-blue-500/20 bg-blue-500/[0.02]' : 'border-white/5'}`}>
                                                    {group.length > 1 && (
                                                        <div className="absolute -top-2 left-3 bg-[#0d0f1a] px-2 text-[8px] font-black text-blue-500 uppercase border border-blue-500/30 rounded-full flex items-center gap-1 z-20">
                                                            <GitCommit size={8}/> LOGIC TREE
                                                        </div>
                                                    )}
                                                    <div className="relative z-10">
                                                        <div className="bg-[#161826] border border-orange-500/30 rounded-xl p-3 relative group overflow-hidden">
                                                            <div className="absolute top-0 right-0 p-1.5 opacity-50"><Crown size={12} className="text-orange-500"/></div>
                                                            <div className="flex justify-between items-start mb-2 relative z-10">
                                                                <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-500 font-bold text-xs border border-orange-500/20">{master.unit}</div>
                                                                <div className="flex gap-1">
                                                                    <button onClick={() => handleOpenEditIngredient(master!)} className="p-1.5 hover:bg-white/10 rounded text-gray-400 hover:text-white transition-colors"><Edit3 size={12}/></button>
                                                                </div>
                                                            </div>
                                                            <h3 className="text-white font-bold text-xs uppercase leading-tight line-clamp-1 mb-1">{master.name}</h3>
                                                            <p className="text-orange-500 font-black italic text-sm">Rp {Math.round(master.pricePerUnit).toLocaleString()}</p>
                                                        </div>
                                                    </div>
                                                    {variants.length > 0 && (
                                                        <div className="relative pl-6 mt-2 space-y-2">
                                                            <div className="absolute left-4 top-[-10px] bottom-6 w-px bg-gradient-to-b from-orange-500/50 to-transparent"></div>
                                                            {variants.map(variant => {
                                                                const ratio = logicRatios[variant.id];
                                                                return (
                                                                    <div key={variant.id} className="relative">
                                                                        <div className="absolute left-[-10px] top-6 w-4 h-px bg-orange-500/30">
                                                                            <div className="absolute -right-1 -top-0.5 w-1 h-1 rounded-full bg-orange-500/50"></div>
                                                                        </div>
                                                                        <div className="bg-[#161826] border border-white/5 hover:border-white/20 rounded-xl p-2 pl-3 flex flex-col gap-1 transition-all">
                                                                             <div className="flex justify-between items-start">
                                                                                <div className="flex-1">
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <CornerDownRight size={10} className="text-gray-600"/>
                                                                                        <div className="text-[9px] font-bold text-gray-400 uppercase">{variant.unit}</div>
                                                                                    </div>
                                                                                    <div className="text-white font-bold text-[10px] leading-tight mt-0.5">{variant.name}</div>
                                                                                </div>
                                                                                <div className="text-right">
                                                                                    <div className="text-orange-500 font-black italic text-[10px]">Rp {Math.round(variant.pricePerUnit).toLocaleString()}</div>
                                                                                </div>
                                                                             </div>
                                                                             <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-white/5">
                                                                                 {ratio ? (
                                                                                     <div className="text-[8px] font-mono text-gray-500 bg-black/20 px-1.5 py-0.5 rounded">
                                                                                         1 {master!.unit} = <span className="text-white">{ratio}</span> {variant.unit}
                                                                                     </div>
                                                                                 ) : (
                                                                                     <div className="text-[8px] text-gray-600 italic">No Logic</div>
                                                                                 )}
                                                                                 <button onClick={() => handleOpenEditIngredient(variant)} className="p-1 hover:bg-white/10 rounded text-gray-500 hover:text-white transition-colors"><Edit3 size={10}/></button>
                                                                             </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                       })
                                   ) : (
                                       letterItems.map((ing) => (
                                           <div key={ing.id} className="group relative bg-[#0d0f1a] border border-white/5 hover:border-orange-500/30 rounded-xl p-3 transition-all hover:bg-[#161826] hover:-translate-y-1 break-inside-avoid">
                                                 <div className="flex justify-between items-start mb-2">
                                                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center text-gray-400 font-bold text-xs border border-white/5">{ing.unit}</div>
                                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                        <button onClick={() => handleOpenEditIngredient(ing)} className="p-1.5 hover:bg-white/10 rounded text-gray-400 hover:text-white"><Edit3 size={10}/></button>
                                                        <button onClick={() => handleDeleteIngredient(ing)} className="p-1.5 hover:bg-red-500/10 rounded text-gray-400 hover:text-red-500"><Trash2 size={10}/></button>
                                                    </div>
                                                 </div>
                                                 <h3 className="text-white font-bold text-xs uppercase leading-tight line-clamp-2 mb-1">{ing.name}</h3>
                                                 <p className="text-orange-500 font-black italic text-sm">Rp {Math.round(ing.pricePerUnit).toLocaleString()}</p>
                                                 <p className="text-[8px] text-gray-600 mt-1 font-mono">{formatDateDisplay(ing.lastUpdated)}</p>
                                           </div>
                                       ))
                                   )}
                                </div>
                            </div>
                        )
                    })}
                    </div>
                    
                 </div>
            )}
            
            {activeTab === 'recipes' && (
                <div className="w-full max-w-[95%] mx-auto animate-in fade-in">
                    {/* ... (Recipe render omitted for brevity, same as existing) ... */}
                    {/* ... */}
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-1.5 h-10 bg-orange-500 rounded-full shadow-2xl"></div>
                        <div>
                            <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">DAFTAR RESEP</h2>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.4em] mt-1.5 ml-0.5">RECIPE MANAGEMENT</p>
                        </div>
                    </div>
                    {/* ... (Recipe View) ... */}
                    {/* RESTORED SLOT MANAGEMENT */}
                    <div className="mb-6 overflow-x-auto custom-scrollbar pb-2">
                         <div className="flex gap-2">
                             {recipeSlotIds.map(slotId => (
                                 <SlotCard 
                                     key={slotId}
                                     id={slotId}
                                     data={recipeSlots[slotId]}
                                     isActive={false} 
                                     onLoad={() => handleLoadRecipeSlot(slotId)}
                                     onSave={() => handleSaveRecipeSlot(slotId)}
                                     onDelete={() => handleDeleteRecipeSlot(slotId)}
                                     onDateChange={(date) => handleUpdateSlotDate(slotId, date, 'recipe')}
                                 />
                             ))}
                             <button onClick={() => handleAddSlot('recipe')} className="min-w-[40px] bg-[#161826] border border-dashed border-white/10 rounded-xl flex items-center justify-center text-gray-600 hover:text-orange-500 hover:border-orange-500/30 transition-all shrink-0"><Plus size={16} /></button>
                         </div>
                    </div>

                    {/* GROUP SELECTOR & VIEW MODES */}
                    <div className="flex flex-col gap-4 mb-6">
                        <div className="w-full overflow-x-auto custom-scrollbar pb-2 flex items-start justify-between gap-4">
                                <div className="flex flex-col gap-2 w-full">
                                    {/* ROW 1: PARENT GROUPS */}
                                    <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
                                        <div className="flex items-center gap-2 pr-2 border-r border-white/5 mr-2">
                                             <span className="text-[9px] font-black text-gray-500 uppercase italic whitespace-nowrap"><Layers size={10} className="inline mr-1"/>INDUK</span>
                                        </div>
                                        <button 
                                            onClick={() => setActiveRecipeGroup('ALL')}
                                            className={`px-3 py-1.5 rounded-lg flex items-center gap-2 text-[10px] font-black uppercase italic whitespace-nowrap transition-all border ${activeRecipeGroup === 'ALL' ? 'bg-white text-black border-white' : 'bg-[#161826] text-gray-500 border-white/10 hover:border-white/30'}`}
                                        >
                                            SEMUA
                                        </button>
                                        
                                        {/* Unique Root Groups */}
                                        {Array.from(new Set(recipeGroups.map(g => g.split('/')[0]))).map(rootGroup => {
                                            const isActive = activeRecipeGroup === rootGroup || activeRecipeGroup.startsWith(rootGroup + '/');
                                            return (
                                                <button 
                                                    key={rootGroup}
                                                    onClick={() => setActiveRecipeGroup(rootGroup)}
                                                    className={`px-3 py-1.5 rounded-lg flex items-center gap-2 text-[10px] font-black uppercase italic whitespace-nowrap transition-all border ${isActive ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#161826] text-gray-500 border-white/10 hover:border-white/30'}`}
                                                >
                                                    <FolderOpen size={10}/> {rootGroup}
                                                </button>
                                            );
                                        })}

                                        <button 
                                            onClick={() => setGroupModal({ isOpen: true })}
                                            className="w-8 h-8 rounded-lg bg-[#161826] border border-dashed border-white/10 flex items-center justify-center text-gray-500 hover:text-white hover:border-white/30 transition-all shrink-0 ml-1"
                                            title="Buat Grup Baru"
                                        >
                                            <Plus size={14}/>
                                        </button>
                                    </div>

                                    {/* ROW 2: SUB GROUPS (Condition: Active group is not ALL) */}
                                    {activeRecipeGroup !== 'ALL' && (
                                        <div className="flex items-center gap-2 animate-in slide-in-from-top-2 fade-in overflow-x-auto custom-scrollbar pb-1">
                                            <div className="flex items-center gap-2 pr-2 border-r border-white/5 mr-2 pl-4">
                                                 <CornerRightDown size={10} className="text-gray-600"/>
                                            </div>
                                            
                                            {/* Sub groups for the selected root */}
                                            {(() => {
                                                const currentRoot = activeRecipeGroup.split('/')[0];
                                                const children = recipeGroups.filter(g => g.startsWith(currentRoot + '/'));
                                                
                                                if (children.length === 0) {
                                                    return (
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[9px] text-gray-600 italic px-2">Tidak ada sub-grup</span>
                                                            <button 
                                                                onClick={() => setGroupModal({ isOpen: true, defaultParent: currentRoot })}
                                                                className="w-5 h-5 rounded-full bg-[#161826] border border-dashed border-white/10 flex items-center justify-center text-gray-500 hover:text-white hover:border-white/30 transition-all shrink-0"
                                                                title="Buat Sub Grup Baru"
                                                            >
                                                                <Plus size={10} />
                                                            </button>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <>
                                                        {children.map(childGroup => {
                                                            const subName = childGroup.split('/').slice(1).join('/');
                                                            return (
                                                                <button 
                                                                    key={childGroup}
                                                                    onClick={() => setActiveRecipeGroup(childGroup)}
                                                                    className={`px-3 py-1 rounded-lg flex items-center gap-2 text-[9px] font-bold uppercase whitespace-nowrap transition-all border ${activeRecipeGroup === childGroup ? 'bg-blue-500/20 text-blue-300 border-blue-500/50' : 'bg-[#161826] text-gray-500 border-white/5 hover:border-white/20'}`}
                                                                >
                                                                    {subName}
                                                                </button>
                                                            );
                                                        })}
                                                        <button 
                                                            onClick={() => setGroupModal({ isOpen: true, defaultParent: currentRoot })}
                                                            className="w-6 h-6 rounded-lg bg-[#161826] border border-dashed border-white/10 flex items-center justify-center text-gray-500 hover:text-white hover:border-white/30 transition-all shrink-0 ml-1"
                                                            title="Buat Sub Grup Baru"
                                                        >
                                                            <Plus size={12} />
                                                        </button>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-4 bg-[#161826] p-1 rounded-lg border border-white/5 shrink-0 self-start">
                                    {/* METRIC TOGGLE */}
                                    {recipeViewMode === 'detail' ? (
                                        // DETAIL MODE: TOGGLE PORTION VS TOTAL
                                        <div className="flex bg-black/20 p-0.5 rounded-md border border-white/5">
                                            <button onClick={() => setDetailViewBasis('portion')} className={`p-1.5 rounded flex items-center gap-1 text-[9px] font-black uppercase transition-all ${detailViewBasis === 'portion' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>
                                                <User size={12}/> PER PORSI
                                            </button>
                                            <button onClick={() => setDetailViewBasis('total')} className={`p-1.5 rounded flex items-center gap-1 text-[9px] font-black uppercase transition-all ${detailViewBasis === 'total' ? 'bg-purple-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>
                                                <Users size={12}/> 1 RESEP FULL
                                            </button>
                                        </div>
                                    ) : (
                                        // GRID/COMPACT MODE: TOGGLE PROFIT VS PRICE (Always Per Portion)
                                        <div className="flex bg-black/20 p-0.5 rounded-md border border-white/5">
                                            <button onClick={() => setRecipeDisplayMetric('profit')} className={`p-1.5 rounded flex items-center gap-1 text-[9px] font-black uppercase transition-all ${recipeDisplayMetric === 'profit' ? 'bg-green-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>
                                                <TrendingUp size={12}/> LABA / PORSI
                                            </button>
                                            <button onClick={() => setRecipeDisplayMetric('price')} className={`p-1.5 rounded flex items-center gap-1 text-[9px] font-black uppercase transition-all ${recipeDisplayMetric === 'price' ? 'bg-orange-500 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>
                                                <DollarSign size={12}/> HARGA / PORSI
                                            </button>
                                        </div>
                                    )}

                                    <div className="w-px h-6 bg-white/10"></div>

                                    <div className="flex items-center gap-1">
                                        <button onClick={() => setRecipeViewMode('grid')} className={`p-1.5 rounded-md transition-all ${recipeViewMode === 'grid' ? 'bg-white text-black' : 'text-gray-500 hover:text-white'}`} title="Grid View"><LayoutGrid size={14}/></button>
                                        <button onClick={() => setRecipeViewMode('detail')} className={`p-1.5 rounded-md transition-all ${recipeViewMode === 'detail' ? 'bg-white text-black' : 'text-gray-500 hover:text-white'}`} title="Detail Mode"><Maximize2 size={14}/></button>
                                        <button onClick={() => setRecipeViewMode('compact')} className={`p-1.5 rounded-md transition-all ${recipeViewMode === 'compact' ? 'bg-white text-black' : 'text-gray-500 hover:text-white'}`} title="Compact / Menu View"><List size={14}/></button>
                                    </div>
                                </div>
                        </div>

                        {/* Active Group Header & Actions */}
                        {activeRecipeGroup !== 'ALL' && (
                            <div className="flex items-center justify-between bg-blue-500/5 border border-blue-500/20 rounded-xl px-4 py-2 animate-in slide-in-from-top-2 fade-in">
                                <div className="flex items-center gap-2">
                                    <FolderOpen size={14} className="text-blue-500"/>
                                    <span className="text-xs font-black text-blue-500 uppercase italic">{activeRecipeGroup.replace(/\//g, ' > ')}</span>
                                    <span className="text-[10px] text-gray-500 font-bold bg-black/20 px-2 py-0.5 rounded-full">{displayedRecipes.length} RESEP</span>
                                </div>
                                <button 
                                    onClick={() => setGroupModal({ isOpen: true, initialGroup: activeRecipeGroup })}
                                    className="flex items-center gap-1.5 text-[10px] font-black text-blue-400 hover:text-white uppercase italic px-3 py-1 rounded-lg hover:bg-blue-500/20 transition-all"
                                >
                                    <Edit3 size={12}/> EDIT GRUP
                                </button>
                            </div>
                        )}
                    </div>

                    {/* RECIPE CONTENT RENDERING */}
                    {recipeViewMode === 'compact' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            {(() => {
                                if (!treeRecipes) return null;
                                const topLevelNodes = (Object.values(treeRecipes.subGroups) as RecipeNode[]).sort((a,b) => a.name.localeCompare(b.name));
                                const rootRecipes = treeRecipes.recipes;

                                return (
                                    <>
                                        {rootRecipes.length > 0 && (
                                            <div className="bg-[#0d0f1a] border border-white/5 rounded-2xl p-4 h-fit break-inside-avoid">
                                                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/5">
                                                    <FolderOpen size={12} className="text-gray-500"/>
                                                    <h4 className="text-xs font-black text-gray-400 uppercase italic">UNGROUPED</h4>
                                                </div>
                                                <RecursiveCompactView 
                                                    node={{name:'ROOT', fullName:'', recipes: rootRecipes, subGroups:{}}} 
                                                    depth={0} 
                                                    ingredients={ingredients}
                                                    setEditingRecipe={setEditingRecipe}
                                                    metric={recipeDisplayMetric}
                                                />
                                            </div>
                                        )}
                                        {topLevelNodes.map(node => (
                                            <div key={node.fullName} className="bg-[#0d0f1a] border border-white/5 rounded-2xl p-4 h-fit break-inside-avoid">
                                                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/5">
                                                    <FolderOpen size={12} className="text-orange-500"/>
                                                    <h4 className="text-xs font-black text-white uppercase italic">{node.name}</h4>
                                                </div>
                                                <RecursiveCompactView 
                                                    node={node} 
                                                    depth={0} 
                                                    ingredients={ingredients}
                                                    setEditingRecipe={setEditingRecipe}
                                                    metric={recipeDisplayMetric}
                                                />
                                            </div>
                                        ))}
                                    </>
                                );
                            })()}
                        </div>
                    ) : (
                        // GRID & DETAIL MODES: Flattened Sections ("Sekat")
                        <div className="space-y-10">
                            {groupedRecipes.map(([groupPath, groupRecipes]) => {
                                const pathParts = groupPath.split('/');
                                const isNested = pathParts.length > 1;

                                return (
                                    <div key={groupPath} className="animate-in fade-in">
                                        {/* SECTION HEADER (SEKAT) */}
                                        <div className="mb-4 sticky top-0 bg-[#07080d]/95 py-2 z-20 backdrop-blur-sm border-b border-white/5">
                                            <div className="flex items-center gap-3">
                                                {isNested ? (
                                                    // DOUBLE HEADER FOR NESTED GROUPS
                                                    <div className="flex flex-col">
                                                        <div className="flex items-center gap-2 mb-1 opacity-50">
                                                            <Layers size={10} className="text-gray-400"/>
                                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{pathParts[0]}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 border-l-2 border-b-2 border-orange-500 rounded-bl-lg"></div>
                                                            <span className="text-sm font-black text-white uppercase italic tracking-wider">{pathParts.slice(1).join(' / ')}</span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    // SINGLE HEADER FOR ROOT GROUPS
                                                    <div className="px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-lg flex items-center gap-2">
                                                        <FolderOpen size={14} className="text-orange-500"/>
                                                        <h3 className="text-sm font-black text-white uppercase italic tracking-wider">
                                                            {groupPath}
                                                        </h3>
                                                    </div>
                                                )}
                                                
                                                <div className="h-px bg-white/10 flex-1 mt-auto mb-1.5 ml-2"></div>
                                                <span className="text-[10px] font-bold text-gray-500 mt-auto mb-1">{groupRecipes.length} RESEP</span>
                                            </div>
                                        </div>

                                        {/* RECIPE GRID */}
                                        <div className={`grid ${recipeViewMode === 'detail' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'} gap-4`}>
                                            {groupRecipes.map(recipe => {
                                                const financials = calculateRecipeFinancials(recipe, ingredients);
                                                
                                                return (
                                                    <div key={recipe.id} className={`bg-[#0d0f1a] border border-white/5 rounded-2xl p-5 hover:border-orange-500/30 transition-all group relative flex flex-col ${recipeViewMode === 'detail' ? 'min-h-[220px]' : ''}`}>
                                                        <div className="flex justify-between items-start mb-4">
                                                            <div className="bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20">
                                                                <span className="text-[8px] text-orange-500 font-black uppercase italic tracking-widest">RESEP</span>
                                                            </div>
                                                            <div className="flex gap-1">
                                                                <button onClick={() => handleCopyRecipe(recipe)} className="w-6 h-6 rounded bg-white/5 flex items-center justify-center text-gray-400 hover:text-blue-400 transition-all"><Copy size={12}/></button>
                                                                <button onClick={() => setEditingRecipe(recipe)} className="w-6 h-6 rounded bg-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-all"><Edit3 size={12}/></button>
                                                                <button onClick={() => setRecipes(recipes.filter(r => r.id !== recipe.id))} className="w-6 h-6 rounded bg-white/5 flex items-center justify-center text-gray-400 hover:text-red-500 transition-all"><Trash2 size={12}/></button>
                                                            </div>
                                                        </div>
                                                        
                                                        <h3 className="text-lg font-black text-white italic uppercase mb-1 leading-tight line-clamp-2" title={recipe.name}>{recipe.name}</h3>
                                                        
                                                        {recipeViewMode === 'detail' && (
                                                            <div className="mb-4 flex items-center gap-2 text-[9px] text-gray-500 font-mono mt-1">
                                                                <Calendar size={10}/>
                                                                {recipe.lastUpdated ? new Date(recipe.lastUpdated).toLocaleDateString() : 'Belum disimpan'}
                                                            </div>
                                                        )}

                                                        <div className="mt-auto space-y-2">
                                                            {recipeViewMode === 'detail' ? (
                                                                <>
                                                                    <div className="flex justify-between items-end">
                                                                        <span className="text-[9px] text-gray-500 font-bold uppercase">{detailViewBasis === 'total' ? 'TOTAL JUAL (1 RESEP)' : 'HARGA JUAL (PER PORSI)'}</span>
                                                                        <span className="text-sm font-black text-white">Rp {Math.round(detailViewBasis === 'total' ? financials.priceTotal : financials.pricePerPortion).toLocaleString()}</span>
                                                                    </div>
                                                                    <div className="w-full h-px bg-white/5 my-1"></div>
                                                                    <div className="flex justify-between items-end">
                                                                        <span className="text-[9px] text-gray-500 font-bold uppercase">{detailViewBasis === 'total' ? 'TOTAL MODAL' : 'MODAL (HPP)'}</span>
                                                                        <span className="text-xs font-mono text-gray-400">Rp {Math.round(detailViewBasis === 'total' ? financials.costTotal : financials.costPerPortion).toLocaleString()}</span>
                                                                    </div>
                                                                    <div className="flex justify-between items-end">
                                                                        <span className="text-[9px] text-gray-500 font-bold uppercase">MARGIN</span>
                                                                        <span className={`text-xs font-black ${financials.margin >= 30 ? 'text-green-500' : 'text-orange-500'}`}>{financials.margin.toFixed(1)}%</span>
                                                                    </div>
                                                                    <div className="bg-black/30 rounded-xl border border-white/5 p-3 mt-2">
                                                                        <div className="flex justify-between items-center">
                                                                            <span className="text-[8px] text-gray-500 font-black uppercase italic tracking-widest">{detailViewBasis === 'total' ? 'LABA TOTAL' : 'LABA / PORSI'}</span>
                                                                            <span className="font-black italic text-lg text-green-500">Rp {Math.round(detailViewBasis === 'total' ? financials.profitTotal : financials.profitPerPortion).toLocaleString()}</span>
                                                                        </div>
                                                                    </div>
                                                                </>
                                                            ) : (
                                                                <div className="mt-4">
                                                                    <p className="text-[9px] text-gray-500 font-bold uppercase mb-1">
                                                                        {recipeDisplayMetric === 'profit' ? 'LABA BERSIH / PORSI' : 'HARGA JUAL / PORSI'}
                                                                    </p>
                                                                    <p className={`text-2xl font-black italic tracking-tight ${recipeDisplayMetric === 'profit' ? 'text-green-500' : 'text-orange-500'}`}>
                                                                        Rp {Math.round(recipeDisplayMetric === 'profit' ? financials.profitPerPortion : financials.pricePerPortion).toLocaleString()}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                            
                            {/* "ADD NEW" BUTTON AS A CARD AT THE END */}
                            <div className="mt-8 border-t border-white/5 pt-8">
                                <div className={`grid ${recipeViewMode === 'detail' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'} gap-4`}>
                                    <button onClick={() => setEditingRecipe({ id: crypto.randomUUID(), name: 'RESEP BARU', items: [], instructions: '', basePortion: 1, sellingPrice: 0, lastUpdated: new Date().toISOString() })} className="bg-[#161826] border-2 border-dashed border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center gap-4 text-gray-500 hover:text-orange-500 hover:border-orange-500/30 transition-all cursor-pointer min-h-[220px]">
                                        <div className="w-12 h-12 rounded-full bg-black/20 flex items-center justify-center"><Plus size={24} /></div>
                                        <span className="text-[10px] font-black uppercase italic tracking-widest">TAMBAH RESEP BARU</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ... (REST OF THE TABS UNCHANGED) ... */}
            {activeTab === 'recipe-hub' && (
                <RecipeHub 
                    ingredients={ingredients}
                    onSaveRecipe={(r: Recipe) => setRecipes([...recipes, r])}
                    notify={notify}
                    hubData={hubData}
                    setHubData={setHubData}
                    onStartAnalysis={(type, text) => handleProcessRecipe(type, text, null)}
                    processState={processState}
                />
            )}
            
            {activeTab === 'compare' && (
                <ComparePage 
                    recipes={recipes} 
                    ingredients={ingredients} 
                    slots={ingredientSlots}
                    activeSlot={activeSlot}
                    recipeSlots={recipeSlots}
                    onUpdateRecipe={(updated: Recipe) => {
                       setRecipes(prev => prev.map(r => r.id === updated.id ? updated : r));
                       notify("Harga resep diperbarui!");
                    }}
                />
            )}
            
            {activeTab === 'simulation' && (
                <SimulationPage 
                    recipes={recipes}
                    ingredients={ingredients}
                    currentPlan={simulationState.plan}
                    currentPrices={simulationState.prices}
                    onUpdatePlan={(plan) => setSimulationState(prev => ({...prev, plan}))}
                    onUpdatePrices={(prices) => setSimulationState(prev => ({...prev, prices}))}
                    
                    // Added props for overhead
                    overheadItems={overheadItems}
                    onUpdateOverheads={setOverheadItems}

                    simulationSlots={simulationSlots}
                    slotIds={simulationSlotIds}
                    onSaveSlot={handleSaveSimulationSlot}
                    onLoadSlot={handleLoadSimulationSlot}
                    onDeleteSlot={handleDeleteSimulationSlot}
                    onAddSlot={() => handleAddSlot('simulation')}
                    onDateChange={(id, date) => handleUpdateSlotDate(id, date, 'simulation')}
                />
            )}

            {activeTab === 'logic' && (
                <LogicPage 
                    ingredients={ingredients}
                    onUpdateIngredients={(updated) => {
                        setIngredients(updated);
                        notify("Database bahan berhasil disinkronisasi dengan rumus!");
                    }}
                    savedRatios={logicRatios}
                    savedMasters={logicMasters}
                    onSaveLogic={(ratios, masters) => {
                        setLogicRatios(ratios);
                        setLogicMasters(masters);
                        notify("Logika & Rumus berhasil disimpan!");
                    }}
                />
            )}
            
            {activeTab === 'history' && (
                <HistoryPage 
                    recipes={recipes}
                    recipeSlots={recipeSlots}
                    ingredientSlots={ingredientSlots}
                    currentIngredients={ingredients}
                    historyPoints={historyPoints}
                    setHistoryPoints={setHistoryPoints}
                    notify={notify}
                />
            )}
        </main>

        {editingRecipe && (
            <EditRecipeModal 
                recipe={editingRecipe}
                ingredients={ingredients}
                onClose={() => setEditingRecipe(null)}
                onSave={(updated: Recipe) => {
                    const idx = recipes.findIndex(r => r.id === updated.id);
                    if(idx >= 0) {
                        const newRecipes = [...recipes];
                        newRecipes[idx] = updated;
                        setRecipes(newRecipes);
                    } else {
                        setRecipes([...recipes, updated]);
                    }
                    setEditingRecipe(null);
                    notify("Resep berhasil disimpan!");
                }}
            />
        )}

        <RecipeGroupModal 
            isOpen={groupModal.isOpen}
            onClose={() => setGroupModal({ isOpen: false })}
            recipes={recipes}
            existingGroups={recipeGroups}
            initialGroup={groupModal.initialGroup}
            defaultParent={groupModal.defaultParent}
            onSave={handleSaveRecipeGroup}
            onDelete={handleDeleteRecipeGroup}
        />
        
        {/* GLOBAL MODALS */}
        <ConfirmationModal 
            isOpen={confirmModal.isOpen}
            title={confirmModal.title}
            message={confirmModal.message}
            confirmLabel={confirmModal.confirmLabel}
            isDanger={confirmModal.isDanger}
            onConfirm={confirmModal.onConfirm}
            onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        />

        {/* LOGIC IMPACT MODAL */}
        <LogicImpactModal 
            isOpen={impactModal.isOpen}
            sourceItem={impactModal.sourceItem!}
            impacts={impactModal.impacts}
            onSync={handleConfirmImpactSync}
            onNewLogic={handleConfirmNewLogic}
            onCancel={() => setImpactModal({ isOpen: false, sourceItem: null, impacts: [], pendingUpdate: null })}
        />

        <IngredientInputModal 
            isOpen={ingredientModal.isOpen}
            mode={ingredientModal.mode}
            initialData={ingredientModal.data}
            onSave={handleSaveIngredientModal}
            onClose={() => setIngredientModal(prev => ({ ...prev, isOpen: false }))}
        />

        {/* RESTORE CONFLICT MODAL */}
        {conflictData && (
            <RestoreConflictModal
                currentData={{
                    ingredients,
                    recipes,
                    logicRatios
                }}
                backupData={conflictData}
                onConfirm={handleRestoreMerge}
                onCancel={() => setConflictData(null)}
            />
        )}

        {/* BACKUP SELECTION MODAL */}
        {backupModalOpen && (
            <BackupSelectionModal 
                fullData={{
                    ingredients, recipes, logicRatios, logicMasters, ingredientSlots, recipeSlots,
                    simulationSlots, historyPoints, customGroups, simulationState, profiles,
                    slotIds, recipeSlotIds, simulationSlotIds, overheadItems
                }}
                onConfirm={handleConfirmBackup}
                onCancel={() => setBackupModalOpen(false)}
            />
        )}

        {/* ... (Restore Strategy Modal and Restore Report Modal remain unchanged) ... */}
        {restoreStaging && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/90 backdrop-blur-sm animate-in fade-in" onClick={() => setRestoreStaging(null)}></div>
              <div className="relative bg-[#161826] border border-blue-500/30 w-full max-w-lg rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h3 className="text-xl font-black text-white italic uppercase flex items-center gap-2"><FileJson size={24} className="text-blue-500"/> RESTORE DATA</h3>
                        <p className="text-gray-400 text-xs mt-1">Analisa isi file backup sebelum dipulihkan.</p>
                    </div>
                    <button onClick={() => setRestoreStaging(null)} className="text-gray-500 hover:text-white"><X size={20}/></button>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-6">
                    {/* Ingredients Stats */}
                    <div className="bg-black/30 rounded-xl p-3 border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase italic text-gray-500 mb-2">
                            <Database size={12}/> DATA BAHAN
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <span className="text-green-500 font-bold text-xs">{restoreStaging.stats.ingredients.new} BARU</span>
                                {restoreStaging.stats.ingredients.conflict > 0 && <span className="text-orange-500 font-bold text-xs block">{restoreStaging.stats.ingredients.conflict} KONFLIK</span>}
                            </div>
                            <span className="text-white font-black text-xl">{restoreStaging.stats.ingredients.total}</span>
                        </div>
                    </div>

                    {/* Recipes Stats */}
                    <div className="bg-black/30 rounded-xl p-3 border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase italic text-gray-500 mb-2">
                            <Utensils size={12}/> DATA RESEP
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <span className="text-green-500 font-bold text-xs">{restoreStaging.stats.recipes.new} BARU</span>
                                {restoreStaging.stats.recipes.conflict > 0 && <span className="text-orange-500 font-bold text-xs block">{restoreStaging.stats.recipes.conflict} KONFLIK</span>}
                            </div>
                            <span className="text-white font-black text-xl">{restoreStaging.stats.recipes.total}</span>
                        </div>
                    </div>

                    {/* System Stats */}
                    <div className="bg-black/30 rounded-xl p-3 border border-white/5 col-span-2 flex justify-between items-center">
                        <div className="flex gap-4">
                            <div className="text-center">
                                <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><Calculator size={10}/> LOGIKA</p>
                                <p className="text-white font-black">{restoreStaging.stats.logic.count}</p>
                            </div>
                            <div className="w-px bg-white/10 h-8"></div>
                            <div className="text-center">
                                <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><History size={10}/> HISTORI</p>
                                <p className="text-white font-black">{restoreStaging.stats.history.count}</p>
                            </div>
                            <div className="w-px bg-white/10 h-8"></div>
                            <div className="text-center">
                                <p className="text-[9px] font-bold text-gray-500 uppercase flex items-center gap-1 justify-center"><Archive size={10}/> SLOT</p>
                                <p className="text-white font-black">{restoreStaging.stats.slots.ing + restoreStaging.stats.slots.rec + restoreStaging.stats.slots.sim}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <button 
                        onClick={() => {
                            setConflictData(restoreStaging.data);
                            setRestoreStaging(null);
                        }}
                        className="w-full bg-[#161826] hover:bg-purple-600/20 border border-white/10 hover:border-purple-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                    >
                        <div className="bg-purple-500/10 p-2 rounded-full text-purple-500"><LayoutGrid size={18}/></div>
                        <div>
                            <div className="font-black text-white text-xs uppercase italic">PILIH MANUAL (MIX)</div>
                            <p className="text-[9px] text-gray-500">Lihat detail konflik dan pilih data mana yang ingin disimpan <span className="text-purple-400 font-bold">(Kiri/Kanan)</span>.</p>
                        </div>
                    </button>

                    <button 
                        onClick={() => executeRestore('merge_keep_current')}
                        className="w-full bg-[#161826] hover:bg-blue-600/20 border border-white/10 hover:border-blue-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                    >
                        <div className="bg-blue-500/10 p-2 rounded-full text-blue-500"><CheckCircle2 size={18}/></div>
                        <div>
                            <div className="font-black text-white text-xs uppercase italic">GABUNGKAN (PRIORITAS DATA LAMA)</div>
                            <p className="text-[9px] text-gray-500">Data baru ditambahkan. Jika ID sama, data di aplikasi <span className="text-white font-bold">TIDAK BERUBAH</span>.</p>
                        </div>
                    </button>

                    <button 
                        onClick={() => executeRestore('merge_overwrite')}
                        className="w-full bg-[#161826] hover:bg-orange-600/20 border border-white/10 hover:border-orange-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                    >
                        <div className="bg-orange-500/10 p-2 rounded-full text-orange-500"><ArrowDownToLine size={18}/></div>
                        <div>
                            <div className="font-black text-white text-xs uppercase italic">GABUNGKAN (TIMPA DENGAN BACKUP)</div>
                            <p className="text-[9px] text-gray-500">Data baru ditambahkan. Jika ID sama, data di aplikasi <span className="text-orange-500 font-bold">DIUPDATE</span> dari backup.</p>
                        </div>
                    </button>

                    <button 
                        onClick={() => executeRestore('replace_all')}
                        className="w-full bg-[#161826] hover:bg-red-600/20 border border-white/10 hover:border-red-500/50 p-3 rounded-xl text-left group transition-all flex items-center gap-3"
                    >
                        <div className="bg-red-500/10 p-2 rounded-full text-red-500"><RefreshCcw size={18}/></div>
                        <div>
                            <div className="font-black text-white text-xs uppercase italic">GANTI SEMUA (RESET & RESTORE)</div>
                            <p className="text-[9px] text-gray-500"><span className="text-red-500 font-bold">HAPUS TOTAL</span> data saat ini dan gantikan sepenuhnya dengan isi file backup.</p>
                        </div>
                    </button>
                </div>
              </div>
            </div>
        )}

        {/* RESTORE REPORT MODAL remains unchanged */}
        {restoreReport && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/90 backdrop-blur-sm animate-in fade-in" onClick={() => setRestoreReport(null)}></div>
              <div className="relative bg-[#161826] border border-green-500/30 w-full max-w-md rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                 <div className="flex items-center gap-4 mb-6">
                     <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center text-green-500">
                         <CheckCircle2 size={24}/>
                     </div>
                     <div>
                        <h3 className="text-xl font-black text-white italic uppercase">RESTORE BERHASIL</h3>
                        <p className="text-xs text-gray-400">Ringkasan perubahan data:</p>
                     </div>
                 </div>
                 
                 <div className="space-y-4 mb-6">
                     {/* Category Rows */}
                     <div className="bg-black/30 p-3 rounded-xl border border-white/5 flex justify-between items-center">
                         <div className="flex items-center gap-2 text-xs font-bold text-gray-400"><Database size={14}/> BAHAN BAKU</div>
                         <div className="flex gap-3 text-xs">
                             <span className="text-green-500 font-black">+{restoreReport.ingredients.added} Baru</span>
                             <span className="text-orange-500 font-black">{restoreReport.ingredients.updated} Update</span>
                         </div>
                     </div>
                     <div className="bg-black/30 p-3 rounded-xl border border-white/5 flex justify-between items-center">
                         <div className="flex items-center gap-2 text-xs font-bold text-gray-400"><Utensils size={14}/> RESEP</div>
                         <div className="flex gap-3 text-xs">
                             <span className="text-green-500 font-black">+{restoreReport.recipes.added} Baru</span>
                             <span className="text-orange-500 font-black">{restoreReport.recipes.updated} Update</span>
                         </div>
                     </div>
                     
                     {/* System Logs */}
                     {restoreReport.system.length > 0 && (
                         <div className="bg-blue-500/10 p-3 rounded-xl border border-blue-500/20">
                             <p className="text-[10px] font-black uppercase text-blue-400 mb-1">SYSTEM UPDATE</p>
                             <ul className="text-[10px] text-gray-300 list-disc list-inside">
                                 {restoreReport.system.map((log, i) => <li key={i}>{log}</li>)}
                             </ul>
                         </div>
                     )}
                 </div>

                 <button onClick={() => setRestoreReport(null)} className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black uppercase italic text-xs shadow-lg transition-all">
                     SELESAI
                 </button>
              </div>
            </div>
        )}
    </div>
  );
};

export default App;
