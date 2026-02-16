
export type AppTab = 'input' | 'recipes' | 'ingredients' | 'compare' | 'recipe-hub' | 'logic' | 'history' | 'simulation' | 'cloud';

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  pricePerUnit: number;
  lastPrice: number;
  lastUpdated: string;
  imageUrl?: string; // Added support for images later
}

export interface RecipeItem {
  ingredientId: string;
  amount: number;
  name?: string; // For temporary display or unlinked items
  unit?: string;
  price?: number; // For manual overrides or snapshots
}

export interface Recipe {
  id: string;
  name: string;
  items: RecipeItem[];
  instructions: string;
  basePortion: number;
  sellingPrice: number;
  group?: string; // New field for grouping
  lastUpdated?: string; // New field for date management
  imageUrl?: string; // Added support for images
}

export interface ReceiptItemData {
  name: string;
  amount: number;
  unit: string;
  price: number;
  ingredientId?: string; // 'new' or existing UUID
  tempId?: string;
  date?: string;
}

export interface ShoppingEvent {
  date: string;
  store: string;
  ingredients: ReceiptItemData[];
}

export interface ReceiptProfile {
  id: string;
  name: string;
  ingredients: Ingredient[];
}

export interface IngredientSlot {
    name: string;
    date: string;
    data: Ingredient[];
}

export interface RecipeSlot {
    name: string;
    date: string;
    data: Recipe[];
}

export interface SimulationPlanItem {
    id: string;
    recipeId: string;
    quantity: number;
}

export interface OverheadItem {
    id: string;
    name: string;
    amount: number;
    type: 'fixed' | 'percent' | 'per_portion'; // fixed (Rp/bln), percent (% omset), per_portion (Rp/porsi)
}

export interface SimulationSlot {
    name: string;
    date: string;
    plan: SimulationPlanItem[];
    prices: {[key:string]: number};
    overheads?: OverheadItem[]; // Added overheads to slot
}

export interface HistoryPoint {
    id: string;
    recipeSource: string; // 'current' or slot ID
    ingredientSource: string; // 'current' or slot ID
}

export interface CloudSlot {
    id: string;
    name: string;
    lastSynced: string;
    isAuto?: boolean;
    data?: any; // The full backup blob
}