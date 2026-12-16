import { GoogleGenAI } from "@google/genai";
import customError from "../utils/customError";

/**
 * The main Gemini model used by every AI feature in Jobsift
 * (resume analyzer, mock interview, cover-letter drafts).
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

/**
 * Models tried, in order, when the main model is overloaded (503) or rate
 * limited (429). Set GEMINI_FALLBACK_MODELS as a comma-separated list to change them.
 */
export const GEMINI_FALLBACK_MODELS = (
    process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.5-flash-lite,gemini-flash-lite-latest"
)
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m && m !== GEMINI_MODEL);

export function getGeminiApiKey() {
    return process.env.GEMINI_API_KEY;
}

type GeminiFailure = { status: number; reason: string };

function readFailure(err: unknown): GeminiFailure {
    const raw = err instanceof Error ? err.message : String(err);
    try {
        const parsed = JSON.parse(raw);
        return {
            status: Number(parsed?.error?.code) || 0,
            reason: String(parsed?.error?.details?.[0]?.reason ?? parsed?.error?.status ?? ""),
        };
    } catch {
        return { status: Number((err as { status?: number })?.status) || 0, reason: "" };
    }
}

const isAuthFailure = ({ status, reason }: GeminiFailure) =>
    status === 401 ||
    status === 403 ||
    /API_KEY|ACCOUNT_STATE|UNAUTHENTICATED|PERMISSION_DENIED/.test(reason);

// Worth trying again or on another model: overloaded, rate limited, server error, model missing.
const isRetryable = ({ status }: GeminiFailure) =>
    status === 429 || status === 404 || status >= 500 || status === 0;

/**
 * Turn a Gemini API failure into a short message for users. Gemini's own
 * 401/403 must not reach the browser as 401, or the app would treat it as
 * the user being logged out.
 */
function toUserError(failure: GeminiFailure) {
    if (isAuthFailure(failure)) {
        return customError(
            503,
            "The AI service is not available: the server's Gemini API key is invalid or disabled. Please contact the site admin.",
        );
    }
    if (failure.status === 429 || failure.status === 503) {
        return customError(
            503,
            "The AI service is busy right now. Please wait a minute and try again.",
        );
    }
    if (failure.status === 404) {
        return customError(503, "The configured AI model is not available. Please contact the site admin.");
    }
    return customError(502, "The AI service could not complete the request. Please try again.");
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function gemini(prompt: string) {
    const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
    // Main model twice (a short spike often clears in a second), then each fallback once.
    const attempts = [GEMINI_MODEL, GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS];
    let lastFailure: GeminiFailure = { status: 0, reason: "" };

    for (let i = 0; i < attempts.length; i++) {
        const model = attempts[i];
        try {
            // Basic call; Gemini doesn't enforce JSON mode, so post-parse carefully.
            const res = await ai.models.generateContent({ model, contents: prompt });
            if (i > 0) console.warn("[gemini] succeeded after retry", { model, attempt: i + 1 });
            // The JS SDK exposes response.text for plain text parts.
            return res.text || "{}";
        } catch (err) {
            lastFailure = readFailure(err);
            console.error("[gemini] request failed", { ...lastFailure, model, attempt: i + 1 });
            if (isAuthFailure(lastFailure) || !isRetryable(lastFailure)) break;
            if (i === 0) await wait(1000);
        }
    }
    throw toUserError(lastFailure);
}

export default gemini;