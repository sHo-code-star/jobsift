"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { fetcherClient } from "@/utils/fetcherClient";
import { FlaskConical, Loader2, Mic } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface TestPayment {
    tranId: string;
    credits: number;
    amount: number;
    currency: string;
    status: "pending" | "paid" | "failed" | "cancelled";
}

// Test checkout, used while no payment gateway is set up. No money moves:
// confirming here adds the interviews straight away.
const Page = () => {
    const router = useRouter();
    const [payment, setPayment] = useState<TestPayment | null>(null);
    const [missing, setMissing] = useState(false);
    const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);

    useEffect(() => {
        const tranId = new URLSearchParams(window.location.search).get("tran") ?? "";
        fetcherClient(`/payment/test/${encodeURIComponent(tranId)}`).then((res) => {
            if (res?.success) setPayment(res.data as TestPayment);
            else setMissing(true);
        });
    }, []);

    const finish = async (action: "pay" | "cancel") => {
        if (!payment) return;
        setBusy(action);
        try {
            const res = await fetch(`${API_BASE_URL}/payment/test/${encodeURIComponent(payment.tranId)}/${action}`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: "{}",
            });
            const json = await res.json();
            if (!res.ok) {
                toast.error(json?.message || "Could not complete the payment.");
                setBusy(null);
                return;
            }
            router.push(`/mock-interview?payment=${action === "pay" ? "success" : "cancelled"}`);
        } catch {
            toast.error("Could not reach the payment service.");
            setBusy(null);
        }
    };

    return (
        <ContainerWrapper>
            <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-lg items-center pb-12 pt-16 sm:pt-20">
                <div className="w-full space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                            <span className="font-semibold">Test mode.</span> No real money is charged. Online payment
                            through SSLCommerz turns on once the merchant account is verified.
                        </p>
                    </div>

                    {missing ? (
                        <div className="space-y-4 text-center">
                            <p className="text-sm text-slate-600">This checkout was not found or has expired.</p>
                            <Button asChild variant="outline">
                                <Link href="/mock-interview">Back to mock interviews</Link>
                            </Button>
                        </div>
                    ) : !payment ? (
                        <div className="flex min-h-40 items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
                        </div>
                    ) : (
                        <>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">Checkout</p>
                                <h1 className="mt-1 text-2xl font-bold text-slate-900">Mock interview pack</h1>
                            </div>
                            <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                                        <Mic className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">{payment.credits} AI mock interviews</p>
                                        <p className="text-xs text-slate-500">Order {payment.tranId}</p>
                                    </div>
                                </div>
                                <p className="text-lg font-bold text-slate-900">৳{payment.amount}</p>
                            </div>

                            {payment.status === "pending" ? (
                                <div className="flex flex-col gap-3 sm:flex-row">
                                    <Button className="sm:flex-1" size="lg" disabled={busy !== null} onClick={() => finish("pay")}>
                                        {busy === "pay" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                        Pay ৳{payment.amount} (test)
                                    </Button>
                                    <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => finish("cancel")}>
                                        Cancel
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-4 text-center">
                                    <p className="text-sm text-slate-600">
                                        This order is already {payment.status === "paid" ? "paid" : payment.status}.
                                    </p>
                                    <Button asChild variant="outline">
                                        <Link href="/mock-interview">Back to mock interviews</Link>
                                    </Button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </ContainerWrapper>
    );
};

export default Page;
