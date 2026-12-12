"use client";

import { useLiveUpdates } from "@/context/socketContext";
import { fetcherClient } from "@/utils/fetcherClient";
import { formateCapitalized } from "@/utils/formateCapitalized";
import { salaryFormat } from "@/utils/salaryFormat";
import { ArrowRight, Radio } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type FreshJob = {
    _id: string;
    title?: string;
    location?: string;
    employmentMode?: string;
    jobType?: string;
    salaryRange?: { min?: number; max?: number; currency?: string };
    createdAt?: string;
    openings?: string;
};

const shortAgo = (date?: string) => {
    if (!date) return "";
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
};

/** The newest open roles, refreshed live, for the homepage hero. */
const FreshRoles = () => {
    const [jobs, setJobs] = useState<FreshJob[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [, setTick] = useState(0);

    const load = useCallback(async () => {
        const result = await fetcherClient("/job/get-all-jobs?limit=4&page=1");
        if (result?.success && Array.isArray(result.data)) setJobs(result.data);
        setLoaded(true);
    }, []);

    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        // Refresh the list every minute and the "x minutes ago" labels every 30 seconds.
        const refresh = setInterval(() => void load(), 60_000);
        const tick = setInterval(() => setTick((t) => t + 1), 30_000);
        return () => {
            clearTimeout(first);
            clearInterval(refresh);
            clearInterval(tick);
        };
    }, [load]);

    // A newly published job arrives as a live notification for signed-in users.
    useLiveUpdates(["job"], () => void load());

    return (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-xl shadow-violet-950/10 backdrop-blur">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </span>
                    Fresh roles, updated live
                </p>
                <Radio className="h-4 w-4 text-violet-600" aria-hidden="true" />
            </div>

            <ul className="divide-y divide-slate-100">
                {!loaded &&
                    Array.from({ length: 3 }).map((_, index) => (
                        <li key={index} className="animate-pulse px-5 py-4">
                            <div className="h-4 w-2/3 rounded bg-slate-100" />
                            <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                        </li>
                    ))}
                {loaded && jobs.length === 0 && (
                    <li className="px-5 py-6 text-sm text-slate-500">New roles will show up here as soon as they&apos;re posted.</li>
                )}
                {jobs.map((job) => {
                    const salary = salaryFormat(job.salaryRange);
                    const details = [
                        job.location ? formateCapitalized(job.location) : null,
                        job.jobType ? formateCapitalized(job.jobType) : null,
                        salary?.text ?? null,
                    ].filter(Boolean);
                    return (
                        <li key={job._id}>
                            <Link
                                href={`/job/${job._id}`}
                                className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-violet-50/60"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-900">{job.title}</p>
                                    <p className="mt-0.5 truncate text-xs text-slate-500">{details.join(" · ")}</p>
                                </div>
                                <div className="shrink-0 text-right">
                                    {job.employmentMode && (
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                                            {job.employmentMode}
                                        </p>
                                    )}
                                    <p className="mt-1 text-[11px] font-semibold text-violet-700">
                                        {shortAgo(job.createdAt ?? job.openings)}
                                    </p>
                                </div>
                            </Link>
                        </li>
                    );
                })}
            </ul>

            <Link
                href="/find-jobs?page=1"
                className="flex items-center justify-center gap-1.5 border-t border-slate-100 px-5 py-3 text-xs font-semibold text-violet-700 hover:bg-violet-50/60"
            >
                See all open roles <ArrowRight className="h-3.5 w-3.5" />
            </Link>
        </div>
    );
};

export default FreshRoles;
