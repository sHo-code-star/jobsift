"use client";

import { usePremium } from "@/hooks/use-premium";
import { hasAnyPlan } from "@/lib/premium";
import { useAuthStore } from "@/state/store";
import { Crown } from "lucide-react";
import Link from "next/link";

/**
 * "Go Pro" for visitors and candidates without a plan; a "Pro" badge once a
 * plan is active. Hidden for recruiters and admins (premium is for candidates).
 */
const GoProButton = ({ inDrawer = false }: { inDrawer?: boolean }) => {
    const role = useAuthStore((state) => state.user?.role);
    const { access } = usePremium();
    if (role && role !== "candidate") return null;

    const pro = hasAnyPlan(access);
    const base = inDrawer ? "flex w-full justify-center" : "hidden sm:inline-flex";
    return pro ? (
        <Link
            href="/pricing"
            title="Your JobSift plan"
            className={`${base} h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-3 text-xs font-bold uppercase tracking-wide text-amber-950 shadow-sm shadow-amber-500/30`}
        >
            <Crown className="h-3.5 w-3.5" /> Pro
        </Link>
    ) : (
        <Link
            href="/pricing"
            className={`${base} h-9 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100`}
        >
            <Crown className="h-4 w-4" /> Go Pro
        </Link>
    );
};

export default GoProButton;
