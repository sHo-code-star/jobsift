"use client";

import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { fetcherClient } from "@/utils/fetcherClient";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export interface InterviewQuota {
    freeLimit: number;
    freeUsed: number;
    freeLeft: number;
    credits: number;
    pack: { credits: number; price: number; currency: string };
    paymentMode?: "sslcommerz" | "test" | "off";
}

export const interviewsLeft = (quota: InterviewQuota | null) => (quota ? quota.freeLeft + quota.credits : 0);

// Free interviews left this month, paid credits, and a button to buy a pack:
// through SSLCommerz (bKash, Nagad, Rocket or card) once it is set up, or a
// test checkout where no money moves until then.
const InterviewAllowance = ({ refreshKey = 0, onChange }: { refreshKey?: number; onChange?: (quota: InterviewQuota | null) => void }) => {
    const [quota, setQuota] = useState<InterviewQuota | null>(null);
    const [buying, setBuying] = useState(false);

    useEffect(() => {
        let active = true;
        fetcherClient("/interview/quota").then((res) => {
            if (!active) return;
            const next = res?.success ? (res.data as InterviewQuota) : null;
            setQuota(next);
            onChange?.(next);
        });
        return () => {
            active = false;
        };
    }, [onChange, refreshKey]);

    const buy = async () => {
        setBuying(true);
        try {
            const res = await fetch(`${API_BASE_URL}/payment/interview-pack`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: "{}",
            });
            const json = await res.json();
            if (!res.ok || !json?.data?.url) {
                toast.error(json?.message || "Could not start the payment. Please try again.");
                setBuying(false);
                return;
            }
            window.location.href = json.data.url;
        } catch {
            toast.error("Could not reach the payment service.");
            setBuying(false);
        }
    };

    if (!quota) return null;
    const testMode = quota.paymentMode === "test";
    const { pack } = quota;

    return (
        <section className="flex flex-col gap-4 rounded-3xl border border-violet-100 bg-violet-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100">
                    <Sparkles className="h-5 w-5" />
                </span>
                <div>
                    <p className="text-sm font-semibold text-slate-900">
                        {quota.freeLeft} of {quota.freeLimit} free interviews left this month
                        {quota.credits > 0 ? ` · ${quota.credits} paid interview${quota.credits === 1 ? "" : "s"}` : ""}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                        Need more practice? Get {pack.credits} AI mock interviews for ৳{pack.price}.
                        {quota.paymentMode === "test"
                            ? " Payments are in test mode: no real money is charged."
                            : " Pay with bKash, Nagad, Rocket or card."}
                    </p>
                </div>
            </div>
            <div className="flex flex-col items-start gap-1.5 sm:items-end">
                <Button onClick={buy} disabled={buying || quota.paymentMode === "off"} className="shrink-0">
                    {buying ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening payment…
                        </>
                    ) : (
                        `Buy ${pack.credits} interviews · ৳${pack.price}`
                    )}
                </Button>
                <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5" /> {testMode ? "Test mode · no real payment" : "Secure payment by SSLCommerz"}
                </span>
            </div>
        </section>
    );
};

export default InterviewAllowance;
