import { GoogleGenAI } from "@google/genai";

let genAI: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!genAI) {
    // Priority: process.env.GEMINI_API_KEY -> User provided fallback key
    const apiKey = process.env.GEMINI_API_KEY || "AIzaSyA0-J3-X0qwX8OWcNeAh91eNA7SUh7LIPk";
    
    if (!apiKey) {
      throw new Error("No Gemini API key found. Please set GEMINI_API_KEY.");
    }
    
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
}

/**
 * Prioritized queue of models based on provided limits (RPM/TPM/RPD).
 * We stick with a working model until it fails, then move to the next.
 */
export const MODEL_QUEUE = [
  "gemini-3.1-flash-lite-preview",
  "gemini-2.5-flash-lite-preview-001",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-preview",
  "gemini-flash-latest"
];
