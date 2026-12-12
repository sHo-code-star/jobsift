import { BadgeCheck } from "lucide-react";

/** Shown wherever a company appears once an admin has approved its trade licence. */
export default function VerifiedCompanyBadge({ className = "" }: { className?: string }) {
    return (
        <span
            title="This company's trade licence has been checked by JobSift"
            className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-100 ${className}`}
        >
            <BadgeCheck className="h-3.5 w-3.5" /> Verified company
        </span>
    );
}
