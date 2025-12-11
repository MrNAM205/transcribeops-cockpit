import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODELS } from "../constants";

const getErrorMessage = (error: any): string => {
  let errorMessage = error instanceof Error ? error.message : String(error);
  
  // Clean up internal Google GenAI Flow error prefixes
  if (errorMessage.includes('Fail to execute model for flow_id')) {
    const splitMsg = errorMessage.split('Error:');
    if (splitMsg.length > 1) {
      errorMessage = splitMsg[1].trim();
    }
  }

  try {
    const jsonStart = errorMessage.indexOf('{');
    const jsonEnd = errorMessage.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd !== -1) {
      const jsonStr = errorMessage.substring(jsonStart, jsonEnd + 1);
      const parsed = JSON.parse(jsonStr);
      if (parsed.error && parsed.error.message) {
        errorMessage = parsed.error.message;
      } else if (parsed.message) {
        errorMessage = parsed.message;
      }
    }
  } catch (e) {
    console.warn("Failed to parse error JSON", e);
  }
  
  // Clean up any remaining JSON-like artifacts if the parsing failed but structure exists
  if (errorMessage.includes('"message":')) {
      const match = errorMessage.match(/"message":\s*"([^"]+)"/);
      if (match && match[1]) {
          errorMessage = match[1];
      }
  }

  return errorMessage;
};

export const analyzeMedia = async (
  base64Data: string, 
  mimeType: string, 
  prompt: string,
  modelName: string = GEMINI_MODELS.FLASH
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing. Please check your environment configuration.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const mediaPart = {
    inlineData: {
      data: base64Data,
      mimeType: mimeType,
    },
  };
  
  const promptPart = {
    text: prompt
  };

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: { parts: [mediaPart, promptPart] },
    });
    
    return response.text || "No analysis generated.";
  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    throw new Error(getErrorMessage(error));
  }
};

export const refineText = async (
  initialText: string,
  instruction: string,
  modelName: string = GEMINI_MODELS.FLASH
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `ORIGINAL CONTENT:\n${initialText}\n\nINSTRUCTION: ${instruction}\n\nPerform the instruction on the original content. Return only the updated content in Markdown.`,
    });
    
    return response.text || initialText;
  } catch (error: any) {
    console.error("Gemini Refine Error:", error);
    throw new Error(getErrorMessage(error));
  }
};