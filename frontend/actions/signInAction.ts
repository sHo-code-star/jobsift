"use server";

import { redirect } from "next/navigation";
import { getBackendUrl } from "@/lib/backend";
import { persistBackendCookies } from "@/lib/serverSession";

export default async function signInAction(_previous: { message: string }, formData: FormData) {
    const email = formData.get("email");
    const password = formData.get("password");

    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
        return { message: "Please fill all the fields." };
    }

    let fallback: string;
    try {
        const response = await fetch(getBackendUrl("/auth/login"), {
            method: "POST",
            body: JSON.stringify({ email, password }),
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
        });
        const result = await response.json();
        if (!response.ok || !result?.success) {
            return { message: result?.message || "Sign-in failed. Please try again." };
        }
        await persistBackendCookies(response.headers);
        fallback = result.data.role === "admin" ? "/admin" : `/profile/${result.data._id}`;
    } catch {
        return { message: "Sign-in is temporarily unavailable. Please try again." };
    }

    const next = formData.get("next");
    const safeDestination = typeof next === "string" && next.startsWith("/") &&
        !next.startsWith("//") && !next.includes("\\") && !/[\u0000-\u001f\u007f]/.test(next);
    redirect(safeDestination ? next : fallback);
}