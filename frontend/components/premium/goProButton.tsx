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
    // In the top bar it shrinks to a crown on small screens; the drawer shows the full button.
    const base = inDrawer ? "flex w-full justify-center" : "inline-flex";
    const label = inDrawer ? "" : "hidden sm:inline";
    return pro ? (
        <Link
            href="/pricing"
            title="Your JobSift plan"
            aria-label="Your JobSift Pro plan"
            className={`${base} h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-2.5 sm:px-3 text-xs font-bold uppercase tracking-wide text-amber-950 shadow-sm shadow-amber-500/30`}
        >
            <Crown className="h-3.5 w-3.5" /> <span className={label}>Pro</span>
        </Link>
    ) : (
        <Link
            href="/pricing"
            aria-label="Go Pro"
            className={`${base} h-9 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 sm:px-3.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100`}
        >
            <Crown className="h-4 w-4" /> <span className={label}>Go Pro</span>
        </Link>
    );
};

export default GoProButton;
