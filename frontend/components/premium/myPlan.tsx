"use client";

import { Button } from "@/components/ui/button";
import { daysLeft, longDate, PremiumAccess, taka } from "@/lib/premium";
import { fetcherClient } from "@/utils/fetcherClient";
import { BookOpen, Crown, Mic, Receipt } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface PaymentRow {
    _id: string;
    tranId: string;
    planName: string;
    amount: number;
    status: "paid" | "failed" | "cancelled";
    method?: string;
    cardType?: string;
    paidAt?: string;
    createdAt: string;
}

const statusTone = {
    paid: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    failed: "bg-rose-50 text-rose-700 ring-rose-100",
    cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};

function PassRow({ icon: Icon, name, active, until, usage }: { icon: React.ElementType; name: string; active: boolean; until: string | null; usage: string }) {
    return (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-400"}`}>
                <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${active ? statusTone.paid : statusTone.cancelled}`}>
                        {active ? "Active" : "Locked"}
                    </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                    {active ? `Until ${longDate(until)} (${daysLeft(until)} days left) · ${usage}` : "Not included in your plan."}
                </p>
            </div>
        </div>
    );
}

/** The candidate's passes, this month's use and payment history. */
const MyPlan = ({ access, showHistory = true }: { access: PremiumAccess; showHistory?: boolean }) => {
    const [payments, setPayments] = useState<PaymentRow[] | null>(null);

    useEffect(() => {
        if (!showHistory) return;
        fetcherClient("/payment/my").then((res) => setPayments(res?.success ? (res.data as PaymentRow[]) : []));
    }, [showHistory]);

    const anyActive = access.interviews.active || access.learning.active;

    return (
        <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
                <PassRow
                    icon={Mic}
                    name="AI mock interviews"
                    active={access.interviews.active}
                    until={access.interviews.until}
                    usage={`${access.interviews.usedThisMonth} of ${access.interviews.monthlyLimit} used this month`}
                />
                <PassRow
                    icon={BookOpen}
                    name="Learning paths and AI practice"
                    active={access.learning.active}
                    until={access.learning.until}
                    usage={`${access.learning.practiceUsedThisMonth} of ${access.learning.practiceMonthlyLimit} practice sets this month`}
                />
            </div>
            {!anyActive ? (
                <Button asChild variant="outline">
                    <Link href="/pricing"><Crown className="mr-2 h-4 w-4" /> See plans</Link>
                </Button>
            ) : null}

            {showHistory ? (
                <div className="rounded-2xl border border-slate-200 bg-white">
                    <p className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
                        <Receipt className="h-4 w-4 text-violet-700" /> Payment history
                    </p>
                    {payments === null ? (
                        <p className="px-4 py-4 text-sm text-slate-500">Loading…</p>
                    ) : payments.length === 0 ? (
                        <p className="px-4 py-4 text-sm text-slate-500">No payments yet.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {payments.map((payment) => (
                                <li key={payment._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                                    <div className="min-w-0">
                                        <p className="font-medium text-slate-900">{payment.planName}</p>
                                        <p className="text-xs text-slate-500">
                                            {longDate(payment.paidAt ?? payment.createdAt)} · {payment.tranId}
                                            {payment.method ? ` · ${payment.method}` : ""}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-semibold text-slate-900">{taka(payment.amount)}</span>
                                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${statusTone[payment.status]}`}>
                                            {payment.status}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : null}
        </div>
    );
};

export default MyPlan;
