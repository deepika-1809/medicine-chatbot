
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY || '';

export const getGeminiClient = () => {
  return new GoogleGenAI({ apiKey: API_KEY });
};

export const analyzeSymptoms = async (symptoms: string) => {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: `Analyze these symptoms: ${symptoms}. Identify potential conditions, urgency level, and advice.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          possibleConditions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "A list of potential medical conditions"
          },
          severity: {
            type: Type.STRING,
            enum: ["Low", "Moderate", "High"],
            description: "The estimated severity of the situation"
          },
          advice: {
            type: Type.STRING,
            description: "Practical advice for the patient (e.g. 'See a doctor', 'Hydrate')"
          },
          disclaimer: {
            type: Type.STRING,
            description: "A strong medical disclaimer"
          }
        },
        required: ["possibleConditions", "severity", "advice", "disclaimer"]
      }
    }
  });
  
  return JSON.parse(response.text);
};

export const chatWithGrounding = async (query: string, history: { role: 'user' | 'model', parts: { text: string }[] }[]) => {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [...history, { role: 'user', parts: [{ text: query }] }],
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction: "You are a specialized medical assistant. Provide accurate, empathetic information using real-time search for latest health guidelines or news. Always include a disclaimer that you are an AI, not a doctor."
    }
  });

  const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => ({
    title: chunk.web?.title || 'Resource',
    uri: chunk.web?.uri || '#'
  })).filter(s => s.uri !== '#');

  return {
    text: response.text,
    sources: sources || []
  };
};
