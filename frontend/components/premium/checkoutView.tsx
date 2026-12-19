"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import { Button } from "@/components/ui/button";
import { useSocket } from "@/context/socketContext";
import { Feature, OrderStatus, Receipt, sendJson, taka } from "@/lib/premium";
import { fetcherClient } from "@/utils/fetcherClient";
import { Clock, Loader2, QrCode, Smartphone, XCircle } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import PayApproval from "./payApproval";
import ReceiptCard from "./receiptCard";

interface Order {
    tranId: string;
    status: OrderStatus;
    provider: string;
    plan: { id: string; name: string; features: Feature[] } | null;
    amount: number;
    expiresAt?: string;
    shortCode?: string;
    payUrl?: string;
    failureReason?: string;
    receipt?: Receipt;
}

const endedText: Partial<Record<OrderStatus, string>> = {
    expired: "This checkout timed out after 10 minutes. Nothing was charged.",
    cancelled: "This payment was cancelled. Nothing was charged.",
    failed: "This payment was stopped. Nothing was charged.",
};

// Phones and small screens pay on the same device; laptops show the QR code.
const phoneQuery = "(max-width: 767px), (pointer: coarse)";
function useIsPhone() {
    return useSyncExternalStore(
        (onChange) => {
            const media = window.matchMedia(phoneQuery);
            media.addEventListener("change", onChange);
            return () => media.removeEventListener("change", onChange);
        },
        () => window.matchMedia(phoneQuery).matches,
        () => false,
    );
}

function useCountdown(until?: string) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    const left = until ? Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000)) : 0;
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/**
 * The laptop side of JobSift Pay: a QR code and short code for the phone, a
 * timer, and a live update (socket, with polling as a back-up) once the
 * payment is approved on the phone.
 */
const CheckoutView = () => {
    const { socket } = useSocket();
    const [tranId, setTranId] = useState("");
    const [order, setOrder] = useState<Order | null>(null);
    const [missing, setMissing] = useState(false);
    const [qr, setQr] = useState("");
    const [host, setHost] = useState("jobsift.revexstudio.tech");
    const [cancelling, setCancelling] = useState(false);
    const countdown = useCountdown(order?.expiresAt);
    const isPhone = useIsPhone();
    const [showQr, setShowQr] = useState(false);

    const load = useCallback((id: string) => {
        fetcherClient(`/payment/order/${encodeURIComponent(id)}`).then((res) => {
            if (res?.success) setOrder(res.data as Order);
            else setMissing(true);
        });
    }, []);

    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get("tran") ?? "";
        const timer = window.setTimeout(() => {
            setTranId(id);
            setHost(window.location.host);
            if (id) load(id);
            else setMissing(true);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [load]);

    const pending = order?.status === "pending";

    // Live update from the server when the phone approves or declines.
    useEffect(() => {
        if (!socket || !tranId) return;
        const onUpdate = (update: { tranId?: string }) => {
            if (update?.tranId === tranId) load(tranId);
        };
        socket.on("payment_update", onUpdate);
        return () => {
            socket.off("payment_update", onUpdate);
        };
    }, [socket, tranId, load]);

    // Back-up: check every few seconds while waiting (also catches the timeout).
    useEffect(() => {
        if (!pending || !tranId) return;
        const timer = window.setInterval(() => load(tranId), 4000);
        return () => window.clearInterval(timer);
    }, [pending, tranId, load]);

    useEffect(() => {
        if (!order?.payUrl) return;
        QRCode.toDataURL(order.payUrl, { width: 480, margin: 1, color: { dark: "#1e1b4b", light: "#ffffff" } })
            .then(setQr)
            .catch(() => setQr(""));
    }, [order?.payUrl]);

    const cancel = async () => {
        if (!order) return;
        setCancelling(true);
        const res = await sendJson(`/payment/order/${encodeURIComponent(order.tranId)}/cancel`);
        if (!res.ok) toast.error(res.message || "Could not cancel the payment.");
        load(order.tranId);
        setCancelling(false);
    };

    const nextLinks = order?.plan?.features ?? [];
    const payToken = order?.payUrl ? order.payUrl.split("/pay/")[1] : "";

    return (
        <ContainerWrapper>
            <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-3xl items-center pb-12 pt-24 sm:pt-28">
                <div className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <p className="text-lg font-bold text-violet-800">
                            JobSift <span className="font-semibold text-slate-900">Pay</span>
                        </p>
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                            Test mode · no real money
                        </span>
                    </div>

                    {missing ? (
                        <div className="space-y-4 py-10 text-center">
                            <p className="text-sm text-slate-600">This checkout was not found.</p>
                            <Button asChild variant="outline"><Link href="/pricing">Back to plans</Link></Button>
                        </div>
                    ) : !order ? (
                        <div className="flex min-h-72 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
                    ) : order.status === "paid" && order.receipt ? (
                        <div className="mx-auto max-w-md pt-6">
                            <ReceiptCard receipt={order.receipt}>
                                <Button asChild className="sm:flex-1">
                                    <Link href={nextLinks.includes("interviews") ? "/mock-interview" : "/learning#pro"}>
                                        {nextLinks.includes("interviews") ? "Start a mock interview" : "Start learning"}
                                    </Link>
                                </Button>
                            </ReceiptCard>
                        </div>
                    ) : !pending ? (
                        <div className="space-y-4 py-10 text-center">
                            <XCircle className="mx-auto h-10 w-10 text-amber-500" />
                            <p className="text-sm text-slate-700">{order.failureReason && order.status === "failed" ? `${order.failureReason}. ` : ""}{endedText[order.status]}</p>
                            <Button asChild><Link href="/pricing">Start again</Link></Button>
                        </div>
                    ) : isPhone && !showQr && payToken ? (
                        <div className="space-y-5 pt-5">
                            <PayApproval token={payToken} embedded onFinished={() => load(order.tranId)} />
                            <div className="space-y-2 border-t border-slate-100 pt-4 text-center">
                                <button type="button" onClick={() => setShowQr(true)} className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-700">
                                    <QrCode className="h-4 w-4" /> Pay with a different phone instead
                                </button>
                                <p className="text-xs text-slate-500">You can also cancel this payment by tapping Decline.</p>
                            </div>
                        </div>
                    ) : (
                        <div className="grid gap-8 pt-6 md:grid-cols-[1fr_auto]">
                            <div className="space-y-5">
                                <div>
                                    <p className="text-sm text-slate-500">You are paying for</p>
                                    <p className="text-xl font-semibold text-slate-900">{order.plan?.name} · 30 days</p>
                                    <p className="mt-1 text-3xl font-bold tracking-tight">{taka(order.amount)}</p>
                                </div>
                                <ol className="space-y-3 text-sm text-slate-700">
                                    <li className="flex gap-3">
                                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">1</span>
                                        Scan the QR code with your phone camera.
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">2</span>
                                        <span>
                                            No camera? Open <span className="font-semibold">{host}/pay</span> on
                                            your phone and type the code <span className="font-mono font-semibold">{order.shortCode}</span>.
                                        </span>
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">3</span>
                                        Approve with the 6-digit code we e-mail you. This page updates by itself.
                                    </li>
                                </ol>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Button variant="outline" onClick={cancel} disabled={cancelling}>
                                        {cancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Cancel payment
                                    </Button>
                                    {isPhone ? (
                                        <button type="button" onClick={() => setShowQr(false)} className="text-sm font-medium text-violet-700 hover:underline">
                                            Pay on this phone instead
                                        </button>
                                    ) : order.payUrl ? (
                                        <a href={order.payUrl} target="_blank" rel="noopener" className="text-sm font-medium text-violet-700 hover:underline">
                                            Open the payment page on this device
                                        </a>
                                    ) : null}
                                </div>
                            </div>

                            <div className="flex flex-col items-center gap-3 rounded-3xl border border-violet-100 bg-violet-50/50 p-5">
                                {qr ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={qr} alt="QR code to pay on your phone" width={220} height={220} className="rounded-2xl bg-white p-2 shadow-sm" />
                                ) : (
                                    <div className="grid h-[220px] w-[220px] place-items-center rounded-2xl bg-white"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
                                )}
                                <p className="font-mono text-2xl font-bold tracking-[0.2em] text-slate-900">{order.shortCode}</p>
                                <p className="flex items-center gap-1.5 text-sm text-slate-600">
                                    <Clock className="h-4 w-4" /> Expires in <span className="font-semibold tabular-nums">{countdown}</span>
                                </p>
                                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                    <Smartphone className="h-3.5 w-3.5" /> Waiting for your phone…
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </ContainerWrapper>
    );
};

export default CheckoutView;
