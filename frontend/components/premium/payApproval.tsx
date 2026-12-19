"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderStatus, Receipt, sendJson, taka } from "@/lib/premium";
import { fetcherClient } from "@/utils/fetcherClient";
import { Clock, Loader2, Mail, ShieldCheck, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ReceiptCard from "./receiptCard";

interface PayRequest {
    merchant: string;
    item: string;
    amount: number;
    tranId: string;
    status: OrderStatus;
    expiresAt?: string;
    email: string;
    codeSent: boolean;
    wrongTriesLeft: number;
}

const endedText: Partial<Record<OrderStatus, string>> = {
    expired: "This payment request has expired. Start a new checkout on your computer.",
    cancelled: "This payment was cancelled.",
    failed: "This payment was stopped after too many wrong codes. Start a new checkout on your computer.",
};

/**
 * The phone side of JobSift Pay: shows what is being paid for, e-mails a
 * one-time code to the account holder, and completes the payment with it.
 */
const PayApproval = ({ token }: { token: string }) => {
    const [request, setRequest] = useState<PayRequest | null>(null);
    const [notFound, setNotFound] = useState(false);
    const [code, setCode] = useState("");
    const [sentTo, setSentTo] = useState("");
    const [resendAt, setResendAt] = useState(0);
    const [now, setNow] = useState(() => Date.now());
    const [busy, setBusy] = useState<"send" | "approve" | "decline" | null>(null);
    const [error, setError] = useState("");
    const [receipt, setReceipt] = useState<Receipt | null>(null);

    const load = useCallback(() => {
        fetcherClient(`/jobsift-pay/${encodeURIComponent(token)}`).then((res) => {
            if (res?.success) setRequest(res.data as PayRequest);
            else setNotFound(true);
        });
    }, [token]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    const secondsLeft = request?.expiresAt ? Math.max(0, Math.floor((new Date(request.expiresAt).getTime() - now) / 1000)) : 0;
    const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));
    const codeStep = Boolean(sentTo || request?.codeSent);

    const sendCode = async () => {
        setBusy("send");
        setError("");
        const res = await sendJson(`/jobsift-pay/${encodeURIComponent(token)}/send-code`);
        if (res.ok) {
            setSentTo(res.data?.sentTo ?? request?.email ?? "your e-mail");
            setResendAt(Date.now() + (res.data?.resendIn ?? 60) * 1000);
        } else {
            setError(res.message || "Could not send the code.");
            if (res.status === 409) load();
        }
        setBusy(null);
    };

    const approve = async (event: React.FormEvent) => {
        event.preventDefault();
        setBusy("approve");
        setError("");
        const res = await sendJson(`/jobsift-pay/${encodeURIComponent(token)}/approve`, { code });
        if (res.ok && res.data?.receipt) {
            setReceipt(res.data.receipt as Receipt);
        } else {
            setError(res.message || "Could not approve the payment.");
            setCode("");
            load();
        }
        setBusy(null);
    };

    const decline = async () => {
        if (!window.confirm("Decline this payment?")) return;
        setBusy("decline");
        await sendJson(`/jobsift-pay/${encodeURIComponent(token)}/cancel`);
        load();
        setBusy(null);
    };

    const ended = request && request.status !== "pending" && !receipt;

    return (
        <main className="flex min-h-screen items-start justify-center bg-[#f7f8fc] px-4 pb-12 pt-24 sm:items-center">
            <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <p className="text-lg font-bold text-violet-800">JobSift <span className="font-semibold text-slate-900">Pay</span></p>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">Test mode</span>
                </div>

                {notFound ? (
                    <p className="py-8 text-center text-sm text-slate-600">This payment link is not valid.</p>
                ) : !request ? (
                    <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
                ) : receipt ? (
                    <div className="pt-5">
                        <ReceiptCard receipt={receipt} />
                        <p className="mt-4 text-center text-sm text-slate-500">You can go back to your computer now.</p>
                    </div>
                ) : request.status === "paid" ? (
                    <p className="py-8 text-center text-sm text-slate-700">This payment is already complete. You can go back to your computer.</p>
                ) : ended ? (
                    <div className="space-y-3 py-8 text-center">
                        <XCircle className="mx-auto h-9 w-9 text-amber-500" />
                        <p className="text-sm text-slate-700">{endedText[request.status]}</p>
                    </div>
                ) : (
                    <div className="space-y-5 pt-5">
                        <div className="text-center">
                            <p className="text-sm text-slate-500">Pay {request.merchant}</p>
                            <p className="mt-1 text-4xl font-bold tracking-tight text-slate-900">{taka(request.amount)}</p>
                            <p className="mt-1 text-sm text-slate-600">{request.item}</p>
                        </div>
                        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 text-sm">
                            <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Account</dt><dd className="font-medium">{request.email}</dd></div>
                            <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Order</dt><dd className="break-all font-medium">{request.tranId}</dd></div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-slate-500">Time left</dt>
                                <dd className="flex items-center gap-1 font-medium tabular-nums">
                                    <Clock className="h-3.5 w-3.5" /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                                </dd>
                            </div>
                        </dl>

                        {!codeStep ? (
                            <div className="space-y-2">
                                <Button size="lg" className="w-full" onClick={sendCode} disabled={busy !== null || secondsLeft === 0}>
                                    {busy === "send" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                                    Approve payment
                                </Button>
                                <p className="text-center text-xs text-slate-500">We&apos;ll e-mail a one-time code to the account holder.</p>
                            </div>
                        ) : (
                            <form onSubmit={approve} className="space-y-3">
                                <p className="flex items-start gap-2 rounded-2xl bg-violet-50 p-3 text-sm text-violet-900">
                                    <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                                    Enter the 6-digit code sent to {sentTo || request.email}. It expires in 5 minutes.
                                </p>
                                <Input
                                    value={code}
                                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="••••••"
                                    aria-label="6-digit approval code"
                                    className="h-14 text-center font-mono text-2xl tracking-[0.4em]"
                                />
                                <Button type="submit" size="lg" className="w-full" disabled={code.length !== 6 || busy !== null}>
                                    {busy === "approve" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Pay {taka(request.amount)}
                                </Button>
                                <button
                                    type="button"
                                    onClick={sendCode}
                                    disabled={resendIn > 0 || busy !== null}
                                    className="w-full text-center text-sm font-medium text-violet-700 disabled:text-slate-400"
                                >
                                    {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
                                </button>
                            </form>
                        )}

                        {error ? <p className="text-center text-sm text-rose-600">{error}</p> : null}

                        <button
                            type="button"
                            onClick={decline}
                            disabled={busy !== null}
                            className="w-full text-center text-sm text-slate-500 hover:text-slate-700"
                        >
                            Decline
                        </button>
                    </div>
                )}
            </div>
        </main>
    );
};

export default PayApproval;
