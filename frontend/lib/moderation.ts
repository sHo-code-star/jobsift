import { API_BASE_URL } from "@/lib/api";

export async function moderationRequest<T>(path: string, method = "GET", body?: object): Promise<T> {
    const response = await fetch(`${API_BASE_URL}/admin${path}`, {
        method,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "The request could not be completed");
    return result;
}