import { cn } from "@/lib/utils";
import { CircleDollarSign } from "lucide-react";
import type { SVGProps } from "react";
import type { SalaryCurrency } from "@/utils/salaryFormat";

/** A Taka sign in a circle, drawn to match lucide's CircleDollarSign (lucide has no Taka icon). */
export const CircleTakaSign = ({ className, ...props }: SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("lucide", className)}
        {...props}
    >
        <circle cx="12" cy="12" r="10" />
        <text
            x="12"
            y="16.6"
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill="currentColor"
            stroke="none"
            fontFamily="system-ui, 'Noto Sans Bengali', 'Nirmala UI', sans-serif"
        >
            ৳
        </text>
    </svg>
);

/** The salary icon for a job's currency: ৳ for Taka, $ for Dollar. */
const CurrencyIcon = ({ currency, className }: { currency: SalaryCurrency; className?: string }) =>
    currency === "BDT" ? <CircleTakaSign className={className} /> : <CircleDollarSign className={className} aria-hidden="true" />;

export default CurrencyIcon;