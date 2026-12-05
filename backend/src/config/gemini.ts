import { GoogleGenAI } from "@google/genai";

/**
 * The single Gemini model used by every AI feature in Jobsift
 * (resume analyzer, mock interview, matching prompts).
 * Override with GEMINI_MODEL only if you change it everywhere in the report too.
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

export function getGeminiApiKey() {
    return process.env.GEMINI_API_KEY;
}

async function gemini(prompt: string) {
    const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
    // Basic call; Gemini doesn't enforce JSON mode, so post-parse carefully.
    const res = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
    });
    // The JS SDK exposes response.text for plain text parts.
    return res.text || "{}";
}

export default gemini;