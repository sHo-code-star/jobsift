"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendJson } from "@/lib/premium";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** For phones that can't scan: type the 8-digit code from the checkout page. */
const PayCodeEntry = () => {
    const router = useRouter();
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const digits = code.replace(/\D/g, "").slice(0, 8);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        const res = await sendJson("/jobsift-pay/lookup", { code: digits });
        if (res.ok && res.data?.token) {
            router.push(`/pay/${res.data.token}`);
            return;
        }
        setError(res.message || "No open payment has that code.");
        setBusy(false);
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-5 pb-12 pt-28">
            <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                    <p className="text-lg font-bold text-violet-800">JobSift <span className="font-semibold text-slate-900">Pay</span></p>
                    <h1 className="mt-3 text-xl font-semibold text-slate-900">Enter the payment code</h1>
                    <p className="mt-1 text-sm text-slate-600">Type the 8-digit code shown under the QR code on your computer.</p>
                </div>
                <Input
                    value={digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="1234-5678"
                    aria-label="8-digit payment code"
                    className="h-14 text-center font-mono text-2xl tracking-[0.2em]"
                />
                {error ? <p className="text-sm text-rose-600">{error}</p> : null}
                <Button type="submit" size="lg" className="w-full" disabled={digits.length !== 8 || busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Continue
                </Button>
            </form>
        </main>
    );
};

export default PayCodeEntry;
