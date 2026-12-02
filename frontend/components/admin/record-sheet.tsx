"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, Loader2, PencilLine, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { moderationRequest } from "@/lib/moderation";
import { cn } from "@/lib/utils";
import { dateLabel, labels, type Account, type Job, type Selection, type Verification, useModerationData } from "./admin-data";

const tones: Record<string, string> = {
    draft: "bg-slate-100 text-slate-600",
    pending: "bg-amber-50 text-amber-800",
    unverified: "bg-amber-50 text-amber-800",
    published: "bg-emerald-50 text-emerald-800",
    rejected: "bg-rose-50 text-rose-800",
    blocked: "bg-rose-50 text-rose-800",
    active: "bg-emerald-50 text-emerald-800",
    verified: "bg-emerald-50 text-emerald-800",
    recruiter: "bg-indigo-50 text-indigo-800",
    admin: "bg-violet-50 text-violet-800",
};

export function Status({ value }: { value: string }) {
    return <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tones[value] ?? "bg-slate-100 text-slate-600")}>
        <span className="size-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
        {labels[value] ?? value}
    </span>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return <div className="min-w-0 rounded-xl bg-slate-50 p-3.5">
        <dt className="mb-1 text-xs font-medium text-slate-500">{label}</dt>
        <dd className="break-words text-sm font-medium text-slate-900">{children || "—"}</dd>
    </div>;
}

const textAreaClass = "w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:border-violet-500 focus-visible:outline-2 focus-visible:outline-violet-200";
type Mutate = (path: string, body: object, message: string) => Promise<void>;

function Decision({ label, action, busy, onApprove, onReject }: {
    label: string; action: string; busy: boolean; onApprove: () => void; onReject: (reason: string) => void;
}) {
    const [reason, setReason] = useState("");
    return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="font-semibold text-slate-950">{label}</h3>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
            Rejection reason
            <textarea value={reason} onChange={(event) => setReason(event.target.value)}
                className={textAreaClass} rows={2} maxLength={500} placeholder="Required if you reject" disabled={busy} />
        </label>
        <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={onApprove}><Check />{action}</Button>
            <Button disabled={busy || !reason.trim()} variant="outline" className="text-rose-700 hover:text-rose-800"
                onClick={() => onReject(reason.trim())}>Reject</Button>
        </div>
    </section>;
}

function JobEditor({ job, busy, mutate }: { job: Job; busy: boolean; mutate: Mutate }) {
    const [editing, setEditing] = useState(false);
    const original = {
        title: job.title, location: job.location || "", description: job.description || "",
        jobType: job.jobType || "", employmentMode: job.employmentMode || "",
        experienceLevel: job.experienceLevel || "", deadline: job.deadline?.slice(0, 10) || "",
    };
    const [draft, setDraft] = useState(original);
    const changes = Object.fromEntries((Object.keys(original) as (keyof typeof original)[])
        .filter((field) => draft[field].trim() !== original[field].trim()).map((field) => [field, draft[field]]));
    const path = `/jobs/${job._id}`;

    function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void mutate(`${path}/content`, { ...changes, revision: job.revision }, "Job details saved.");
    }

    return <>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <Status value={job.status} />
            {!editing && <Button variant="outline" size="sm" onClick={() => setEditing(true)} disabled={busy}><PencilLine />Edit job details</Button>}
        </div>
        {job.rejectionReason && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">Review feedback — {job.rejectionReason}</p>}
        <dl className="grid grid-cols-2 gap-2">
            <Field label="Company">{job.company?.name}</Field>
            <Field label="Recruiter">{job.recruiter?.name || job.recruiter?.email}</Field>
            <Field label="Job type">{job.jobType}</Field>
            <Field label="Work setting">{job.employmentMode}</Field>
            <Field label="Experience level">{job.experienceLevel}</Field>
            <Field label="Application deadline">{dateLabel(job.deadline)}</Field>
            <Field label="Posted">{dateLabel(job.createdAt)}</Field>
            <Field label="Listing source">{job.jobId == null ? "Recruiter" : "Import"}</Field>
            {job.jobCategory?.length ? <Field label="Categories">{job.jobCategory.map(({ name }) => name).join(", ")}</Field> : null}
            {job.skillsRequired?.length ? <Field label="Required skills">{job.skillsRequired.map(({ name }) => name).join(", ")}</Field> : null}
        </dl>
        {job.url && /^https?:\/\//i.test(job.url) && <a className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 underline-offset-4 hover:underline"
            target="_blank" rel="noreferrer" href={job.url}>Open original listing <ArrowUpRight className="size-4" /></a>}
        {editing ? <form onSubmit={save} className="space-y-3.5 rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
            <label className="block space-y-1.5 text-sm font-medium">Job title
                <Input required value={draft.title} maxLength={160} onChange={(event) => setDraft({ ...draft, title: event.target.value })} disabled={busy} />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">Location
                <Input value={draft.location} maxLength={160} onChange={(event) => setDraft({ ...draft, location: event.target.value })} disabled={busy} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
                {([
                    { field: "jobType", label: "Employment type", values: ["full-time", "part-time", "contract", "internship"] },
                    { field: "employmentMode", label: "Work arrangement", values: ["Remote", "Hybrid", "Onsite"] },
                    { field: "experienceLevel", label: "Experience level", values: ["entry", "mid", "senior", "lead"] },
                ] as const).map(({ field, label, values }) => (
                    <label className="block space-y-1.5 text-sm font-medium" key={field}>{label}
                        <select value={draft[field]} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                            className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm" disabled={busy}>
                            {!values.some((value) => value === original[field]) && <option disabled value={original[field]}>{original[field] || "Choose an option"}</option>}
                            {values.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                    </label>
                ))}
                <label className="block space-y-1.5 text-sm font-medium">Application deadline
                    <Input type="date" value={draft.deadline} required={Boolean(original.deadline)}
                        onChange={(event) => setDraft({ ...draft, deadline: event.target.value })} disabled={busy} />
                </label>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">Description (plain text)
                <textarea className={textAreaClass} rows={8} value={draft.description} maxLength={15000}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })} disabled={busy} />
            </label>
            <div className="flex gap-2">
                <Button type="submit" disabled={busy || !draft.title.trim() || !Object.keys(changes).length}>Save changes</Button>
                <Button variant="ghost" type="button" disabled={busy} onClick={() => { setDraft(original); setEditing(false); }}>Cancel</Button>
            </div>
        </form> : <section className="space-y-2">
            <h3 className="font-semibold text-slate-950">Job description</h3>
            {job.location && <p className="text-sm font-medium text-slate-700">{job.location}</p>}
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{job.description || "No description provided."}</p>
        </section>}
        {job.status === "pending" && !editing && <Decision label="Job decision" action="Approve job" busy={busy}
            onApprove={() => void mutate(path, { status: "published", revision: job.revision }, "Job approved.")}
            onReject={(reason) => void mutate(path, { status: "rejected", reason, revision: job.revision }, "Job rejected.")} />}
    </>;
}

function JobDetails({ id, busy, mutate }: { id: string; busy: boolean; mutate: Mutate }) {
    const result = useModerationData<{ data: Job }>(`/jobs/${id}`, 0);
    if (result?.error) return <p role="alert" className="text-sm text-rose-700">{result.error}</p>;
    if (!result?.data) return <Loading />;
    return <JobEditor job={result.data.data} busy={busy} mutate={mutate} />;
}

function AccountDetails({ account, busy, mutate }: { account: Account; busy: boolean; mutate: Mutate }) {
    const [name, setName] = useState(account.name || "");
    const [confirm, setConfirm] = useState(false);
    const path = `/users/${account._id}`;
    const access = account.isBlocked ? "Unblock user" : "Block user";
    return <>
        <div className="flex flex-wrap gap-2"><Status value={account.role} /><Status value={account.isBlocked ? "blocked" : account.isVerified ? "active" : "unverified"} /></div>
        <dl className="grid grid-cols-2 gap-2">
            <Field label="Email">{account.email}</Field>
            <Field label="Email verification">{account.isVerified ? "Verified" : "Unverified"}</Field>
            <Field label="Joined">{dateLabel(account.createdAt)}</Field>
            {account.role === "recruiter" && <Field label="Company">{account.company?.name}</Field>}
        </dl>
        {account.role !== "admin" && <>
            <form className="space-y-3 rounded-2xl border border-slate-200 p-4" onSubmit={(event) => {
                event.preventDefault();
                void mutate(`${path}/profile`, { name: name.trim() }, "Display name saved.");
            }}>
                <label className="block space-y-1.5 text-sm font-medium">Display name
                    <Input required value={name} onChange={(event) => setName(event.target.value)} maxLength={100} disabled={busy} />
                </label>
                <Button variant="outline" disabled={busy || !name.trim() || name.trim() === account.name}>Save display name</Button>
            </form>
            <section className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-950">Account access</h3>
                {confirm && <p className="text-sm text-slate-600">Blocking signs the user out and prevents them from signing in.</p>}
                <div className="flex flex-wrap gap-2">
                    <Button variant={confirm ? "destructive" : "outline"} disabled={busy} onClick={() => {
                        if (!account.isBlocked && !confirm) { setConfirm(true); return; }
                        void mutate(`${path}/block`, { isBlocked: !account.isBlocked }, account.isBlocked ? "User unblocked." : "User blocked.");
                    }}><ShieldAlert />{confirm ? "Confirm block" : access}</Button>
                    {confirm && <Button variant="ghost" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>}
                </div>
            </section>
        </>}
    </>;
}

function VerificationDetails({ account, busy, mutate }: { account: Account; busy: boolean; mutate: Mutate }) {
    const path = `/users/${account._id}/verification`;
    const result = useModerationData<{ data: Verification }>(path, 0);
    if (result?.error) return <p role="alert" className="text-sm text-rose-700">{result.error}</p>;
    if (!result?.data) return <Loading />;
    const { status, businessDocument, businessReference, nid, reason } = result.data.data;
    return <>
        <Status value={status} />
        <dl className="grid grid-cols-2 gap-2">
            <Field label="Company">{account.company?.name}</Field>
            <Field label="Recruiter email">{account.email}</Field>
            {status === "pending" && <>
                <Field label={businessDocument === "tin" ? "Company TIN" : "Trade licence"}>{businessReference}</Field>
                <Field label="Recruiter NID">{nid}</Field>
            </>}
        </dl>
        {reason && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">Review feedback — {reason}</p>}
        {status === "pending" && <>
            <p className="flex gap-2 text-sm leading-6 text-slate-600"><ShieldCheck className="mt-1 size-4 shrink-0 text-violet-700" />Check both references against the original records before approving.</p>
            <Decision label="Verification decision" action="Verify recruiter" busy={busy}
                onApprove={() => void mutate(path, { status: "verified" }, "Recruiter verified.")}
                onReject={(reason) => void mutate(path, { status: "rejected", reason }, "Verification rejected.")} />
        </>}
    </>;
}

function Loading() {
    return <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" />Loading details…</p>;
}

export default function RecordSheet({ selection, onClose, onSaved, onRestoreFocus }: {
    selection: Selection; onClose: () => void; onSaved: (message: string) => void; onRestoreFocus: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function mutate(path: string, body: object, message: string) {
        setBusy(true);
        setError("");
        try {
            await moderationRequest(path, "PATCH", body);
            onSaved(message);
        } catch (err) {
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
        <SheetContent className="z-[70] flex h-dvh w-full flex-col gap-0 overflow-hidden sm:max-w-[36rem]"
            onCloseAutoFocus={(event) => { event.preventDefault(); onRestoreFocus(); }}>
            <SheetHeader className="border-b border-slate-100 px-5 pt-6 pb-5 sm:px-7">
                <SheetDescription className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
                    {selection.kind === "job" ? "Job details" : selection.kind === "verification" ? "Recruiter verification" : "User account"}
                </SheetDescription>
                <SheetTitle className="pr-6 text-xl tracking-tight">
                    {selection.kind === "job" ? selection.title : selection.account.name || selection.account.email}
                </SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7" aria-busy={busy}>
                {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                {selection.kind === "job" ? <JobDetails id={selection.id} busy={busy} mutate={mutate} />
                    : selection.kind === "verification" ? <VerificationDetails account={selection.account} busy={busy} mutate={mutate} />
                    : <AccountDetails account={selection.account} busy={busy} mutate={mutate} />}
            </div>
        </SheetContent>
    </Sheet>;
}