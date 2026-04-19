import { GoogleGenAI, Type, Schema } from "@google/genai";
import { GeminiVibeResponse } from "../types";

// NOTE: In a production app, never expose API keys on the client side.
// This should be proxied through a backend. 
// For this demo, we assume process.env.API_KEY is available.
const apiKey = process.env.API_KEY || ''; 

const ai = new GoogleGenAI({ apiKey });

const vibeSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    color: {
      type: Type.STRING,
      description: "Hex color code for the light (e.g. #FF0000)",
    },
    brightness: {
      type: Type.INTEGER,
      description: "Brightness level from 0 to 100",
    },
    reason: {
      type: Type.STRING,
      description: "A short, witty reason for choosing this setting.",
    }
  },
  required: ["color", "brightness", "reason"],
};

export const generateSmartVibe = async (prompt: string): Promise<GeminiVibeResponse> => {
  if (!apiKey) {
    throw new Error("Gemini API Key is missing.");
  }

  try {
    const model = "gemini-2.5-flash"; 
    
    const response = await ai.models.generateContent({
      model,
      contents: `You are an expert lighting designer and smart home assistant. 
      The user wants to set a specific mood or "vibe" for their room.
      User request: "${prompt}".
      Determine the best color (hex) and brightness (0-100) for this request.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: vibeSchema,
        temperature: 0.7,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    return JSON.parse(text) as GeminiVibeResponse;
  } catch (error) {
    console.error("Gemini AI Error:", error);
    throw error;
  }
};