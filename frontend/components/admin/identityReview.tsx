"use client";

import { Button } from "@/components/ui/button";
import { moderationRequest } from "@/lib/moderation";
import { cn } from "@/lib/utils";
import { Check, ExternalLink, FileText, Loader2, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type Status = "pending" | "verified" | "rejected";

type Submission = {
    _id: string;
    name?: string;
    email: string;
    role: "candidate" | "recruiter";
    company?: { name?: string };
    status: Status;
    reason?: string;
    submittedAt?: string;
    documents: { kind: string; label: string }[];
};

type DocumentLink = { kind: string; label: string; originalName?: string; url: string };

const statusTabs: { value: Status; label: string }[] = [
    { value: "pending", label: "Waiting for review" },
    { value: "verified", label: "Approved" },
    { value: "rejected", label: "Rejected" },
];

/** Admins open each person's legal documents and approve or reject them by hand. */
export default function IdentityReview({ revision, onChanged }: { revision: number; onChanged: () => void }) {
    const [status, setStatus] = useState<Status>("pending");
    const [rows, setRows] = useState<Submission[]>();
    const [error, setError] = useState("");
    const [links, setLinks] = useState<Record<string, DocumentLink[]>>({});
    const [busy, setBusy] = useState("");
    const [rejecting, setRejecting] = useState<string>();
    const [reason, setReason] = useState("");

    const load = useCallback(async () => {
        try {
            const result = await moderationRequest<{ data: Submission[] }>(`/identity?status=${status}`);
            setRows(result.data);
            setError("");
        } catch (err) {
            setError((err as Error).message);
        }
    }, [status]);

    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        return () => clearTimeout(first);
    }, [load, revision]);

    async function viewDocuments(id: string) {
        setBusy(`view-${id}`);
        try {
            const result = await moderationRequest<{ data: { documents: DocumentLink[] } }>(`/users/${id}/identity`);
            setLinks((current) => ({ ...current, [id]: result.data.documents }));
        } catch (err) {
            toast.error((err as Error).message);
        } finally {
            setBusy("");
        }
    }

    async function decide(id: string, decision: "verified" | "rejected") {
        if (decision === "rejected" && !reason.trim()) {
            toast.error("Write a short reason so the person knows what to fix");
            return;
        }
        setBusy(`${decision}-${id}`);
        try {
            await moderationRequest(`/users/${id}/identity`, "PATCH", {
                status: decision,
                ...(decision === "rejected" ? { reason: reason.trim() } : {}),
            });
            toast.success(decision === "verified" ? "Documents approved" : "Documents rejected");
            setRejecting(undefined);
            setReason("");
            await load();
            onChanged();
        } catch (err) {
            toast.error((err as Error).message);
        } finally {
            setBusy("");
        }
    }

    return (
        <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_5px_18px_rgba(34,28,61,0.04)] sm:p-6" aria-label="Legal documents">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
                        <ShieldCheck className="h-5 w-5 text-violet-700" /> Legal documents
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Check each ID (recruiters also send a company ID card, and may add a trade licence that verifies their company), then approve or reject. Links expire after 10 minutes.
                    </p>
                </div>
                <div className="flex gap-1 rounded-xl bg-slate-50 p-1">
                    {statusTabs.map((tab) => (
                        <button key={tab.value} type="button" onClick={() => { setRows(undefined); setStatus(tab.value); }}
                            className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold", status === tab.value ? "bg-white text-violet-800 shadow-sm" : "text-slate-500 hover:text-slate-800")}>
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            {!rows && !error && <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin text-violet-700" /></div>}
            {rows?.length === 0 && <p className="mt-6 rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">Nothing here right now.</p>}

            <ul className="mt-4 space-y-3">
                {rows?.map((row) => (
                    <li key={row._id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-semibold text-slate-900">
                                    {row.name || row.email}
                                    <span className={cn("ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold", row.role === "recruiter" ? "bg-violet-50 text-violet-700" : "bg-sky-50 text-sky-700")}>
                                        {row.role === "recruiter" ? "Recruiter" : "Candidate"}
                                    </span>
                                </p>
                                <p className="mt-0.5 truncate text-sm text-slate-500">
                                    {[row.email, row.company?.name].filter(Boolean).join(" · ")}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    {row.documents.map((d) => d.label).join(" + ")}
                                    {row.submittedAt ? ` · submitted ${new Date(row.submittedAt).toLocaleString()}` : ""}
                                </p>
                                {row.reason && <p className="mt-1 text-xs text-rose-600">Rejection reason: {row.reason}</p>}
                            </div>
                            <Button type="button" variant="outline" size="sm" disabled={busy === `view-${row._id}`} onClick={() => void viewDocuments(row._id)}>
                                {busy === `view-${row._id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                                View documents
                            </Button>
                        </div>

                        {links[row._id] && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {links[row._id].map((document) => (
                                    <a key={document.kind} href={document.url} target="_blank" rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100">
                                        {document.label} <ExternalLink className="h-3 w-3" />
                                    </a>
                                ))}
                            </div>
                        )}

                        {row.status === "pending" && (
                            <div className="mt-4 border-t border-slate-100 pt-3">
                                {rejecting === row._id ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus
                                            placeholder="Reason, e.g. photo is blurry or name doesn't match"
                                            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
                                        <Button type="button" size="sm" variant="destructive" disabled={busy === `rejected-${row._id}`} onClick={() => void decide(row._id, "rejected")}>
                                            {busy === `rejected-${row._id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}Reject
                                        </Button>
                                        <Button type="button" size="sm" variant="ghost" onClick={() => { setRejecting(undefined); setReason(""); }}>Cancel</Button>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap gap-2">
                                        <Button type="button" size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={busy === `verified-${row._id}`} onClick={() => void decide(row._id, "verified")}>
                                            {busy === `verified-${row._id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Approve
                                        </Button>
                                        <Button type="button" size="sm" variant="outline" className="border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => { setRejecting(row._id); setReason(""); }}>
                                            <X className="h-3.5 w-3.5" />Reject…
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
