"use client";

import { daysLeft, longDate, PremiumAccess } from "@/lib/premium";
import { Crown } from "lucide-react";
import Link from "next/link";
import PremiumGate from "./premiumGate";

/** Interview Pro status, or the paywall when the candidate has no plan for it. */
const InterviewAccess = ({ access }: { access: PremiumAccess | null | undefined }) => {
    if (access === undefined) return null;
    if (!access?.interviews.active) return <PremiumGate feature="interviews" />;
    const { until, usedThisMonth, monthlyLimit } = access.interviews;
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm text-amber-900">
            <span className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-600" />
                <span>
                    <span className="font-semibold">Interview Pro</span> until {longDate(until)} ({daysLeft(until)} days left) ·{" "}
                    {usedThisMonth} of {monthlyLimit} interviews used this month
                </span>
            </span>
            <Link href="/pricing" className="font-medium text-amber-800 hover:underline">Manage plan</Link>
        </div>
    );
};

export default InterviewAccess;
