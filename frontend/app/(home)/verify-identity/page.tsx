"use client";

import { Button } from "@/components/ui/button";
import { useLiveUpdates } from "@/context/socketContext";
import { API_BASE_URL } from "@/lib/api";
import { BadgeCheck, Clock3, FileText, LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

type Verification = {
    role: "candidate" | "recruiter";
    status: "unsubmitted" | "pending" | "verified" | "rejected";
    reason?: string;
    submittedAt?: string;
    hasTradeLicence?: boolean;
    hasVerifiedBadge?: boolean;
    companyVerified?: boolean;
    documents: { kind: string; label: string }[];
};

const fileInputClass =
    "block w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:h-11 file:border-0 file:bg-violet-50 file:px-3 file:text-sm file:font-semibold file:text-violet-700";

export default function VerifyIdentityPage() {
    const [verification, setVerification] = useState<Verification>();
    const [loadError, setLoadError] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/identity`, { credentials: "include" });
            const result = await res.json();
            if (!res.ok) throw new Error(result?.message || "Couldn't load your verification status");
            setVerification(result.data);
        } catch (error) {
            setLoadError((error as Error).message);
        }
    }, []);

    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        return () => clearTimeout(first);
    }, [load]);

    // An admin's decision arrives as a live notification.
    useLiveUpdates(["system"], () => void load());

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSaving(true);
        try {
            const res = await fetch(`${API_BASE_URL}/identity`, {
                method: "POST",
                credentials: "include",
                body: new FormData(event.currentTarget),
            });
            const result = await res.json().catch(() => null);
            if (!res.ok) throw new Error(result?.message || "Upload failed. Please try again.");
            toast.success("Documents submitted. An admin will review them soon.");
            await load();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    const isRecruiter = verification?.role === "recruiter";
    const canUpload = verification?.status === "unsubmitted" || verification?.status === "rejected";

    return (
        <main className="min-h-screen bg-[#f7f8fc] px-5 pb-16 pt-28 sm:pt-32">
            <div className="mx-auto max-w-2xl space-y-5">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Account</p>
                    <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Identity verification</h1>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        {isRecruiter
                            ? "Recruiters upload a photo ID and their company ID card. Once an admin approves them, you get the Verified badge. Adding your company's trade licence is optional, and it gives your company profile a Verified company badge."
                            : "Candidates upload a photo ID (NID, passport or driving licence). You can apply for jobs once an admin approves it."}{" "}
                        Only JobSift admins can see your documents.
                    </p>
                </div>

                {loadError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</p>}

                {!verification && !loadError && (
                    <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white py-12">
                        <LoaderCircle className="h-5 w-5 animate-spin text-violet-700" />
                    </div>
                )}

                {verification && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        {verification.status === "verified" && (
                            <StatusRow icon={<BadgeCheck className="h-5 w-5" />} tone="emerald" title="Verified"
                                text={isRecruiter
                                    ? verification.companyVerified
                                        ? "Your documents and trade licence are approved. You show the Verified badge and your company shows the Verified company badge."
                                        : `Your documents are approved and you show the Verified badge.${verification.reason && !verification.hasTradeLicence ? ` Your trade licence wasn't approved: ${verification.reason}.` : ""} Add your company's trade licence below to verify your company too.`
                                    : "Your documents are approved. You can apply for jobs."} />
                        )}
                        {verification.status === "pending" && (
                            <StatusRow icon={<Clock3 className="h-5 w-5" />} tone="amber" title="Waiting for review"
                                text={isRecruiter
                                    ? `Your documents are with an admin. You can already post jobs and hire while you wait.${verification.hasTradeLicence ? " Your company gets the Verified company badge once the trade licence is approved." : ""}`
                                    : "Your document is with an admin. You can apply for jobs as soon as it's approved."} />
                        )}
                        {verification.status === "rejected" && (
                            <StatusRow icon={<ShieldAlert className="h-5 w-5" />} tone="rose" title="Not approved"
                                text={`${verification.reason ? `Reason: ${verification.reason}. ` : ""}Please upload your documents again.`} />
                        )}
                        {verification.status === "unsubmitted" && (
                            <StatusRow icon={<ShieldCheck className="h-5 w-5" />} tone="violet" title="Not submitted yet"
                                text={isRecruiter ? "Upload your photo ID and company ID card to start posting jobs." : "Upload your ID. Once an admin approves it, you can apply for jobs."} />
                        )}

                        {verification.documents.length > 0 && !canUpload && (
                            <ul className="mt-4 space-y-2">
                                {verification.documents.map((document) => (
                                    <li key={document.kind} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                                        <FileText className="h-4 w-4 text-violet-700" /> {document.label}
                                    </li>
                                ))}
                            </ul>
                        )}

                        {isRecruiter && !canUpload && !verification.hasTradeLicence && !verification.companyVerified && (
                            <form className="mt-5 space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4" onSubmit={submit}>
                                <label className="grid gap-2 text-sm font-medium text-slate-800">
                                    <span>Add your trade licence <span className="font-normal text-slate-400">(optional)</span></span>
                                    <input type="file" name="tradeLicence" required
                                        accept="image/jpeg,image/png,image/webp,application/pdf" className={fileInputClass} />
                                    <TradeLicenceNote />
                                </label>
                                <Button type="submit" disabled={saving} className="h-10 rounded-xl bg-emerald-700 px-4 hover:bg-emerald-800">
                                    {saving ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Uploading…</> : "Submit trade licence"}
                                </Button>
                            </form>
                        )}

                        {canUpload && (
                            <form className="mt-5 space-y-4" onSubmit={submit}>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="grid gap-2 text-sm font-medium text-slate-800">
                                        ID type
                                        <select name="identityDocumentType" required defaultValue="nid"
                                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100">
                                            <option value="nid">National ID card (NID)</option>
                                            <option value="passport">Passport</option>
                                            <option value="driving-licence">Driving licence</option>
                                        </select>
                                    </label>
                                    <label className="grid gap-2 text-sm font-medium text-slate-800">
                                        ID document
                                        <input type="file" name="identityDocument" required
                                            accept="image/jpeg,image/png,image/webp,application/pdf" className={fileInputClass} />
                                    </label>
                                    {isRecruiter && (<>
                                        <label className="grid gap-2 text-sm font-medium text-slate-800 sm:col-span-2">
                                            Company ID card
                                            <input type="file" name="companyIdCard" required
                                                accept="image/jpeg,image/png,image/webp,application/pdf" className={fileInputClass} />
                                            <span className="text-xs font-normal text-slate-500">The staff ID card your company gave you. With your photo ID, it gets you the Verified badge.</span>
                                        </label>
                                        <label className="grid gap-2 text-sm font-medium text-slate-800 sm:col-span-2">
                                            <span>Trade licence <span className="font-normal text-slate-400">(optional)</span></span>
                                            <input type="file" name="tradeLicence"
                                                accept="image/jpeg,image/png,image/webp,application/pdf" className={fileInputClass} />
                                            <TradeLicenceNote />
                                        </label>
                                    </>)}
                                </div>
                                <p className="text-xs text-slate-400">JPG, PNG, WebP or PDF, up to 5 MB each.</p>
                                <Button type="submit" disabled={saving} className="h-11 rounded-xl bg-violet-700 px-5 hover:bg-violet-800">
                                    {saving ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Uploading…</> : "Submit for review"}
                                </Button>
                            </form>
                        )}
                    </section>
                )}

                <p className="text-center text-sm text-slate-500">
                    <Link href="/find-jobs?page=1" className="font-medium text-violet-700 hover:underline">Back to jobs</Link>
                </p>
            </div>
        </main>
    );
}

const tones = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    violet: "bg-violet-50 text-violet-700",
} as const;

function StatusRow({ icon, tone, title, text }: { icon: React.ReactNode; tone: keyof typeof tones; title: string; text: string }) {
    return (
        <div className="flex items-start gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
            <div>
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="mt-0.5 text-sm leading-6 text-slate-600">{text}</p>
            </div>
        </div>
    );
}

/** Shown next to every trade licence upload. */
function TradeLicenceNote() {
    return (
        <span className="flex items-start gap-1.5 text-xs font-normal leading-5 text-emerald-700">
            <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Submit your company&apos;s trade licence to get a Verified company badge on your company profile and job posts. Posting jobs and hiring work without it.
        </span>
    );
}
