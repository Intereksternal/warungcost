import { GoogleGenAI, Type } from "@google/genai";

const getAiClient = () => {
    // API Key is injected by the environment
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const parseShoppingText = async (text: string) => {
    const ai = getAiClient();
    
    // Schema for shopping list parsing
    const ingredientSchema = {
        type: Type.OBJECT,
        properties: {
            name: { type: Type.STRING, description: "Name of the item/ingredient" },
            amount: { type: Type.NUMBER, description: "Numeric amount bought" },
            unit: { type: Type.STRING, description: "Unit of measurement (e.g., kg, gr, pcs, butir, ikat)" },
            price: { type: Type.NUMBER, description: "Total price for this item line" }
        },
        required: ["name", "amount", "unit", "price"]
    };

    const eventSchema = {
        type: Type.OBJECT,
        properties: {
            date: { type: Type.STRING, description: "Date of shopping if mentioned, ISO format YYYY-MM-DD" },
            store: { type: Type.STRING, description: "Name of the store or market" },
            ingredients: {
                type: Type.ARRAY,
                items: ingredientSchema
            }
        }
    };

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Parse the following shopping list text into structured data. 
        Detect the date if present (default to today if not). 
        Extract ingredient names, amounts, units, and total prices.
        
        Text:
        ${text}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    shoppingEvents: {
                        type: Type.ARRAY,
                        items: eventSchema
                    }
                }
            }
        }
    });

    try {
        if (response.text) {
            return JSON.parse(response.text);
        }
    } catch (e) {
        console.error("Failed to parse Gemini response", e);
    }
    return null;
};

export const parseRecipeText = async (text: string) => {
    const ai = getAiClient();

    const itemSchema = {
        type: Type.OBJECT,
        properties: {
            name: { type: Type.STRING, description: "Name of ingredient" },
            amount: { type: Type.NUMBER, description: "Amount needed" },
            unit: { type: Type.STRING, description: "Unit of measurement" }
        },
        required: ["name", "amount", "unit"]
    };

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Parse the following recipe text.
        Extract the recipe name, estimated selling price (if mentioned, else 0), 
        base portion (servings), list of ingredients with amounts, and instructions.
        
        Text:
        ${text}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    sellingPrice: { type: Type.NUMBER },
                    basePortion: { type: Type.NUMBER },
                    instructions: { type: Type.STRING },
                    items: {
                        type: Type.ARRAY,
                        items: itemSchema
                    }
                },
                required: ["name", "items", "instructions"]
            }
        }
    });

    try {
        if (response.text) {
            return JSON.parse(response.text);
        }
    } catch (e) {
        console.error("Failed to parse Gemini response", e);
    }
    return null;
};