import { GoogleGenerativeAI } from "@google/generative-ai";
import { GeminiVibeResponse } from "../types";

const apiKey = process.env.API_KEY || ''; 
const genAI = new GoogleGenerativeAI(apiKey);

export const generateSmartVibe = async (prompt: string): Promise<GeminiVibeResponse> => {
  if (!apiKey) {
    throw new Error("Gemini API Key is missing.");
  }

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
      }
    });

    const result = await model.generateContent(
      `You are an expert lighting designer and smart home assistant.
      The user wants to set a specific mood or "vibe" for their room.
      User request: "${prompt}".
      Determine the best color (hex) and brightness (0-100) for this request.
      Return JSON with keys: color (hex), brightness (number), reason (string).`
    );

    const response = await result.response;
    const text = response.text();
    if (!text) throw new Error("No response from Gemini");

    return JSON.parse(text) as GeminiVibeResponse;
  } catch (error) {
    console.error("Gemini AI Error:", error);
    throw error;
  }
};
