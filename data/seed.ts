import { Ingredient, Recipe, ReceiptProfile } from '../types';

export const DEFAULT_INGREDIENTS: Ingredient[] = [
  { id: '1', name: 'Beras Premium', unit: 'kg', pricePerUnit: 14000, lastPrice: 14000, lastUpdated: new Date().toISOString() },
  { id: '2', name: 'Telur Ayam', unit: 'kg', pricePerUnit: 28000, lastPrice: 28000, lastUpdated: new Date().toISOString() },
  { id: '3', name: 'Bawang Merah', unit: 'kg', pricePerUnit: 35000, lastPrice: 35000, lastUpdated: new Date().toISOString() },
  { id: '4', name: 'Bawang Putih', unit: 'kg', pricePerUnit: 32000, lastPrice: 32000, lastUpdated: new Date().toISOString() },
  { id: '5', name: 'Ayam Fillet', unit: 'kg', pricePerUnit: 45000, lastPrice: 45000, lastUpdated: new Date().toISOString() },
  { id: '6', name: 'Minyak Goreng', unit: 'l', pricePerUnit: 16000, lastPrice: 16000, lastUpdated: new Date().toISOString() },
  { id: '7', name: 'Kecap Manis', unit: 'ml', pricePerUnit: 40, lastPrice: 20000, lastUpdated: new Date().toISOString() }, // 20k per 500ml
  { id: '8', name: 'Garam', unit: 'gr', pricePerUnit: 15, lastPrice: 3000, lastUpdated: new Date().toISOString() }, // 3k per 200gr
];

export const DEFAULT_RECIPES: Recipe[] = [
  {
    id: 'r1',
    name: 'Nasi Goreng Spesial',
    basePortion: 1,
    sellingPrice: 25000,
    lastUpdated: new Date().toISOString(),
    instructions: '1. Tumis bawang.\n2. Masukkan telur dan ayam.\n3. Masukkan nasi dan bumbu.',
    items: [
      { ingredientId: '1', amount: 0.2, unit: 'kg' }, // 200gr rice
      { ingredientId: '2', amount: 0.06, unit: 'kg' }, // ~1 egg
      { ingredientId: '3', amount: 0.01, unit: 'kg' },
      { ingredientId: '4', amount: 0.01, unit: 'kg' },
      { ingredientId: '5', amount: 0.05, unit: 'kg' }, // 50gr chicken
      { ingredientId: '6', amount: 0.02, unit: 'l' },
      { ingredientId: '7', amount: 15, unit: 'ml' },
    ]
  }
];

export const DEFAULT_PROFILES: ReceiptProfile[] = [
  { id: 'p1', name: 'Default Warung', ingredients: [] }
];