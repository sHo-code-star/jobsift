"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function Error({ reset }: { error: Error; reset: () => void }) {
    return (
        <main className="flex min-h-[70vh] items-center justify-center px-5 pt-24">
            <div className="max-w-md text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Something went wrong</p>
                <h1 className="mt-3 text-2xl font-semibold text-slate-950">We couldn’t load this page</h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                    The server may be busy for a moment. Please try again in a few seconds.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                    <button
                        type="button"
                        onClick={() => reset()}
                        className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                    >
                        <RefreshCw className="h-4 w-4" /> Try again
                    </button>
                    <Link href="/find-jobs?page=1" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                        Browse jobs
                    </Link>
                </div>
            </div>
        </main>
    );
}
