"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Building2, MapPin, Pencil } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import VerifiedCompanyBadge from "@/components/common/verifiedCompanyBadge";

type Company = { _id?: string; name?: string; logo?: string; industry?: string; location?: string; hasVerifiedBadge?: boolean };

/** The recruiter's company on their personal Edit Profile page, with a link to edit it. */
export default function RecruiterCompanyCard({ userId, company }: { userId: string; company?: string | Company | null }) {
    const companyId = typeof company === "string" ? company : company?._id;
    const [loaded, setLoaded] = useState<Company | null>(typeof company === "object" && company?.name ? company : null);

    useEffect(() => {
        if (!companyId) return;
        let active = true;
        fetch(`${API_BASE_URL}/company/get-company/${companyId}`, { credentials: "include" })
            .then((res) => res.json())
            .then((result) => { if (active && result?.data) setLoaded(result.data); })
            .catch(() => undefined);
        return () => { active = false; };
    }, [companyId]);

    const editHref = `/profile/${userId}#company-profile`;

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.03]">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Your company</p>
            {loaded?.name ? (
                <>
                    <div className="mt-3 flex items-center gap-3">
                        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-violet-50 text-violet-700">
                            {loaded.logo ? <img src={loaded.logo} alt={`${loaded.name} logo`} className="h-full w-full object-cover" /> : <Building2 className="h-5 w-5" />}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{loaded.name}</p>
                            <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                                {loaded.location && <><MapPin className="h-3 w-3" />{loaded.location}</>}
                                {loaded.location && loaded.industry && " · "}
                                {loaded.industry}
                            </p>
                        </div>
                    </div>
                    <div className="mt-3">
                        {loaded.hasVerifiedBadge ? (
                            <VerifiedCompanyBadge />
                        ) : (
                            <Link href="/verify-identity" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
                                Submit your trade licence to get a Verified company badge <ArrowUpRight className="h-3 w-3" />
                            </Link>
                        )}
                    </div>
                    <p className="mt-3 text-xs leading-5 text-slate-500">
                        Candidates see your company on every job you post. Your personal details are on this page.
                    </p>
                    <Link href={editHref} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-violet-200 hover:text-violet-700">
                        <Pencil className="h-3.5 w-3.5" /> Edit company profile
                    </Link>
                </>
            ) : (
                <>
                    <p className="mt-2 text-sm leading-6 text-slate-600">Add your company’s name, logo and story. Candidates see it on every job you post.</p>
                    <Link href={editHref} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-700 px-3 text-xs font-semibold text-white hover:bg-violet-800">
                        <Building2 className="h-3.5 w-3.5" /> Set up company profile
                    </Link>
                </>
            )}
        </div>
    );
}
