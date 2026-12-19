import { API_BASE_URL } from "@/lib/api";

export type PlanId = "interview-pro" | "learning-pro" | "jobsift-pro";
export type Feature = "interviews" | "learning";

export interface Plan {
    id: PlanId;
    name: string;
    price: number;
    currency: "BDT";
    features: Feature[];
    summary: string;
    highlights: string[];
    bestValue?: boolean;
}

export interface PremiumAccess {
    interviews: { active: boolean; until: string | null; usedThisMonth: number; monthlyLimit: number };
    learning: { active: boolean; until: string | null; practiceUsedThisMonth: number; practiceMonthlyLimit: number };
}

export interface Receipt {
    tranId: string;
    plan: string;
    amount: number;
    currency: string;
    method: string;
    paidAt: string;
    validUntil: string | null;
    email: string;
}

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled" | "expired";

/** Send JSON to the API and read the reply; never throws. */
export async function sendJson(path: string, body: unknown = {}, method = "POST") {
    try {
        const res = await fetch(`${API_BASE_URL}${path}`, {
            method,
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, status: res.status, data: json?.data, message: json?.message as string | undefined };
    } catch {
        return { ok: false, status: 0, data: undefined, message: "Could not reach JobSift. Check your connection." };
    }
}

/** Start buying a plan, then go to the checkout page it returns. */
export async function buyPlan(plan: PlanId) {
    const res = await sendJson("/payment/checkout", { plan });
    if (res.ok && res.data?.url) {
        window.location.href = res.data.url;
        return null;
    }
    return res.message || "Could not start the checkout. Please try again.";
}

export const taka = (amount: number) => `৳${amount.toLocaleString("en-US")}`;

export const longDate = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export const daysLeft = (until?: string | null) =>
    until ? Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000)) : 0;

export const hasAnyPlan = (access?: PremiumAccess | null) => Boolean(access?.interviews.active || access?.learning.active);
