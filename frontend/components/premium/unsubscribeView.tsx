"use client";

import { Button } from "@/components/ui/button";
import { sendJson } from "@/lib/premium";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/** The page behind "Unsubscribe" in a job alert digest e-mail. */
const UnsubscribeView = () => {
    const [state, setState] = useState<"working" | "done" | "bad">("working");

    useEffect(() => {
        const token = new URLSearchParams(window.location.search).get("token") ?? "";
        sendJson("/notification/job-alerts/unsubscribe", { token }).then((res) => setState(res.ok ? "done" : "bad"));
    }, []);

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-5 pb-12 pt-28">
            <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                {state === "working" ? (
                    <Loader2 className="mx-auto h-7 w-7 animate-spin text-violet-700" />
                ) : state === "done" ? (
                    <>
                        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                        <h1 className="text-xl font-semibold text-slate-900">You&apos;re unsubscribed</h1>
                        <p className="text-sm text-slate-600">
                            You won&apos;t get job alert e-mails any more. New matches still appear under the bell when you sign in,
                            and you can turn e-mails back on in Settings.
                        </p>
                    </>
                ) : (
                    <>
                        <XCircle className="mx-auto h-10 w-10 text-amber-500" />
                        <h1 className="text-xl font-semibold text-slate-900">This link didn&apos;t work</h1>
                        <p className="text-sm text-slate-600">Sign in and turn off job alert e-mails in Settings instead.</p>
                    </>
                )}
                <Button asChild variant="outline"><Link href="/find-jobs?page=1">Browse jobs</Link></Button>
            </div>
        </main>
    );
};

export default UnsubscribeView;
