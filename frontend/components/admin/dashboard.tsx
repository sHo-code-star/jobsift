"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import {
    ArrowRight, BriefcaseBusiness, Check, Crown, ChevronLeft, ChevronRight, ClipboardList, Clock3,
    FileCheck2, LayoutDashboard, ListFilter, Loader2, RefreshCw, Search, ShieldCheck, Star, Trash2, UsersRound, X,
} from "lucide-react";
import { moderationRequest } from "@/lib/moderation";
import { useLiveUpdates } from "@/context/socketContext";
import { useAuthStore } from "@/state/store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { jobStates, labels, type Account, type Job, type JobState, type Results, type Selection, type Summary, useModerationData } from "./admin-data";
import RecordSheet, { Status } from "./record-sheet";
import IdentityReview from "./identityReview";
import Subscriptions from "./subscriptions";

type Tab = "overview" | "jobs" | "users" | "verification" | "documents" | "subscriptions";
type Directory = Exclude<Tab, "overview" | "documents" | "subscriptions">;
type OpenRecord = (record: Selection, trigger: HTMLButtonElement) => void;

const tabs = [
    { name: "overview", label: "Overview", icon: LayoutDashboard },
    { name: "jobs", label: "Jobs", icon: BriefcaseBusiness },
    { name: "users", label: "Users", icon: UsersRound },
    { name: "verification", label: "Verification", icon: ShieldCheck },
    { name: "documents", label: "Documents", icon: FileCheck2 },
    { name: "subscriptions", label: "Subscriptions", icon: Crown },
] as const;

const jobColors = { draft: "bg-slate-400", pending: "bg-amber-400", published: "bg-violet-600", rejected: "bg-rose-400" };
const numberFormat = new Intl.NumberFormat("en");
const formatCount = (value?: number) => value === undefined ? "—" : numberFormat.format(value);
const panelClass = "min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_18px_rgba(34,28,61,0.04)]";

function ReviewShortcut({ label, count, onClick, icon: Icon }: {
    label: string; count?: number; onClick: () => void; icon: typeof Clock3;
}) {
    return <button type="button" onClick={onClick}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-violet-200">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-violet-100"><Icon className="size-4" /></span>
        <span className="flex-1 text-sm font-medium">{label}</span>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-sm font-semibold tabular-nums">{formatCount(count)}</span>
        <ArrowRight className="size-3.5 shrink-0 text-violet-200" aria-hidden="true" />
    </button>;
}

function DashboardHeader({ summary, go }: { summary?: Summary; go: (tab: Tab) => void }) {
    return <header className="relative isolate grid overflow-hidden rounded-[1.65rem] bg-[#21183d] text-white shadow-[0_12px_32px_rgba(41,27,79,0.16)] md:grid-cols-[1fr_minmax(285px,350px)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_100%,#533697_0%,transparent_58%),linear-gradient(105deg,#241a40,#312056)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-35 right-56 -z-10 size-80 rounded-full border border-violet-200/15 shadow-[0_0_0_26px_rgba(196,181,253,.055),0_0_0_55px_rgba(196,181,253,.035)]" />
        <div className="px-6 pt-6 pb-2 sm:px-9 sm:pt-8 sm:pb-3 md:flex md:flex-col md:justify-center md:py-9">
            <div className="mb-3 grid size-10 sm:mb-4 sm:size-11 place-items-center rounded-xl border border-white/20 bg-white/10 text-violet-100"><ShieldCheck className="size-5" aria-hidden="true" /></div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-[2.65rem] sm:leading-tight">Admin dashboard</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-violet-100 sm:text-base">Review job listings, manage user access, verify recruiters and supervise Pro plans.</p>
        </div>
        <section className="m-4 space-y-0.5 rounded-2xl border border-white/20 bg-white/10 p-2.5 sm:m-7 md:ml-0" aria-label="Review queue">
            <h2 className="px-2 pt-1 pb-1 text-xs font-semibold tracking-wide text-violet-100">Review queue</h2>
            <ReviewShortcut label="Jobs awaiting review" count={summary?.byStatus.pending} onClick={() => go("jobs")} icon={Clock3} />
            <ReviewShortcut label="Recruiter requests" count={summary?.pendingVerifications} onClick={() => go("verification")} icon={ShieldCheck} />
            <ReviewShortcut label="Legal documents" count={summary?.pendingDocuments} onClick={() => go("documents")} icon={FileCheck2} />
            <ReviewShortcut label="Active Pro subscribers" count={summary?.subscribers} onClick={() => go("subscriptions")} icon={Crown} />
        </section>
    </header>;
}

function Metrics({ summary, go }: { summary?: Summary; go: (tab: Tab) => void }) {
    const cards = [
        { label: "User accounts", value: summary?.users, icon: UsersRound, tone: "bg-indigo-50 text-indigo-700" },
        { label: "Published jobs", value: summary?.byStatus.published, icon: BriefcaseBusiness, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Applications", value: summary?.applications, icon: ClipboardList, tone: "bg-blue-50 text-blue-700" },
        { label: "Jobs pending review", value: summary?.byStatus.pending, icon: Clock3, tone: "bg-amber-50 text-amber-700" },
    ] as const;
    return <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className={cn(panelClass, "relative space-y-3 p-4 sm:p-5")}>
                <div className="flex items-center justify-between gap-2">
                    <span className={cn("grid size-9 place-items-center rounded-lg", tone)}><Icon className="size-4" aria-hidden="true" /></span>
                    {label === "User accounts" && <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-violet-700" type="button" aria-label="Open users" onClick={() => go("users")}>
                        <ArrowRight className="size-4" />
                    </button>}
                </div>
                <div>
                    <dt className="text-xs font-medium text-slate-600 sm:text-sm">{label}</dt>
                    <dd className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums sm:text-3xl">{formatCount(value)}</dd>
                </div>
            </div>
        ))}
    </dl>;
}

function Pipeline({ summary, browse }: { summary?: Summary; browse: (status: JobState) => void }) {
    const count = summary ? Object.values(summary.byStatus).reduce((sum, value) => sum + value, 0) : 0;
    return <section className={cn(panelClass, "space-y-5 p-5 sm:p-6")}>
        <div className="flex items-center justify-between gap-3">
            <div><h2 className="font-semibold tracking-tight text-slate-950">Job pipeline</h2>
                <p className="mt-1 text-sm text-slate-500">Listings by review status</p></div>
            <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">{formatCount(summary ? count : undefined)} total</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            {count > 0 && jobStates.map((status) => <span key={status} className={jobColors[status]}
                style={{ width: `${(summary?.byStatus[status] ?? 0) / count * 100}%` }} />)}
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {jobStates.map((status) => <div key={status} className="relative rounded-xl border border-slate-100 px-3 py-3 transition-colors hover:border-violet-200 hover:bg-violet-50/40">
                <dt className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", jobColors[status])} />
                    <button type="button" onClick={() => browse(status)} className="text-left after:absolute after:inset-0 focus-visible:underline"
                        aria-label={`View ${labels[status].toLowerCase()} jobs`}>{labels[status]}</button>
                </dt>
                <dd className="mt-1.5 pl-3.5 text-lg font-semibold text-slate-950 tabular-nums">{formatCount(summary?.byStatus[status])}</dd>
            </div>)}
        </dl>
    </section>;
}

const directoryOptions = {
    jobs: {
        title: "Job listings", search: "Search job title or location", filter: "Job status",
        options: [["pending", "Pending review"], ["all", "All statuses"], ["draft", "Draft"], ["published", "Published"], ["featured", "Featured"], ["rejected", "Rejected"]],
    },
    users: {
        title: "User directory", search: "Search name or email", filter: "User role",
        options: [["all", "All roles"], ["candidate", "Candidates"], ["recruiter", "Recruiters"], ["admin", "Admins"]],
    },
    verification: {
        title: "Recruiter verification", search: "Search name or email", filter: "Verification status",
        options: [["pending", "Pending review"], ["all", "All recruiters"], ["verified", "Verified"], ["rejected", "Rejected"], ["unsubmitted", "Unsubmitted"]],
    },
} as const;

function DirectoryFilters({ kind, value, onSearch, onFilter, access, onAccess }: {
    kind: Directory; value: string; onSearch: (search: string) => void; onFilter: (filter: string) => void;
    access: string; onAccess: (access: string) => void;
}) {
    const options = directoryOptions[kind];
    const [search, setSearch] = useState("");
    const controlClass = "h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-700 sm:w-auto";
    function submit(event: FormEvent) {
        event.preventDefault();
        onSearch(search.trim());
    }
    return <div className="flex flex-wrap items-center gap-2.5">
        <form onSubmit={submit} className="flex min-w-0 flex-1 gap-1.5 sm:min-w-64">
            <Input type="search" aria-label={options.search} placeholder={options.search}
                value={search} maxLength={100} className="h-10 min-w-0 rounded-lg border-slate-200 bg-white"
                onChange={(event) => {
                    setSearch(event.target.value);
                    if (!event.target.value.trim()) onSearch("");
                }} />
            <Button variant="outline" type="submit" size="icon" className="size-10 rounded-lg" aria-label="Search"><Search /></Button>
        </form>
        <div className="flex w-full gap-2.5 sm:w-auto">
            <select aria-label={options.filter} className={controlClass} value={value} onChange={(event) => onFilter(event.target.value)}>
                {options.options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            {kind === "users" && <select aria-label="Account access" className={controlClass} value={access} onChange={(event) => onAccess(event.target.value)}>
                <option value="all">Any access</option><option value="active">Active</option><option value="unverified">Unverified</option><option value="blocked">Blocked</option>
            </select>}
        </div>
    </div>;
}

const checkboxClass = "size-4 shrink-0 cursor-pointer rounded border-slate-300 accent-violet-700";

function FeatureButton({ featured, busy, title, onToggle }: { featured: boolean; busy: boolean; title: string; onToggle: () => void }) {
    return <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={onToggle}
        aria-pressed={featured} aria-label={featured ? `Remove ${title} from featured jobs` : `Feature ${title}`}
        title={featured ? "Featured — click to remove" : "Make featured"}
        className={cn("size-8 rounded-lg", featured ? "text-amber-500 hover:bg-amber-50 hover:text-amber-600" : "text-slate-400 hover:bg-amber-50 hover:text-amber-500")}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Star className={cn("size-4", featured && "fill-current")} />}
    </Button>;
}

function ResultRow({ primary, secondary, status, note, action, onOpen, selected, onSelect, extra }: {
    primary: string; secondary?: string; status: string; note: string; action: string; onOpen: (event: MouseEvent<HTMLButtonElement>) => void;
    selected?: boolean; onSelect?: (checked: boolean) => void; extra?: ReactNode;
}) {
    return <li className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-t border-slate-100 px-4 py-3.5 first:border-0 sm:grid-cols-[minmax(0,1.65fr)_minmax(7.25rem,1fr)_minmax(6rem,1fr)_8.5rem] sm:px-5", selected && "bg-violet-50/60")}>
        <div className="flex min-w-0 items-center gap-3">
            {onSelect && <input type="checkbox" className={checkboxClass} checked={Boolean(selected)} aria-label={`Select ${primary}`}
                onChange={(event) => onSelect(event.target.checked)} />}
            <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950" title={primary}>{primary}</p>
                {secondary && <p className="mt-0.5 truncate text-xs text-slate-500" title={secondary}>{secondary}</p>}
            </div>
        </div>
        <div className="col-start-1 row-start-2 sm:col-auto sm:row-auto"><Status value={status} /></div>
        <p className="col-start-1 row-start-3 truncate text-xs text-slate-600 sm:col-auto sm:row-auto sm:text-sm">{note}</p>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 sm:col-auto sm:row-auto sm:justify-start">
            {extra}
            <Button type="button" variant="outline" size="sm" aria-label={`${action} ${primary}`}
                className="rounded-lg text-slate-700" onClick={onOpen}>
                {action}<ChevronRight className="size-3.5" />
            </Button>
        </div>
    </li>;
}

function ResultsView({ kind, rows, page, total, onPage, selectAll }: {
    kind: Directory; rows: ReactNode; page: number; total: number; onPage: (page: number) => void; selectAll?: ReactNode;
}) {
    const last = Math.max(1, Math.ceil(total / 20));
    return <>
        <div className="hidden grid-cols-[minmax(0,1.65fr)_minmax(7.25rem,1fr)_minmax(6rem,1fr)_8.5rem] gap-3 border-y border-slate-100 bg-slate-50/75 px-5 py-2.5 text-xs font-medium text-slate-600 sm:grid">
            <span className="flex items-center gap-3">{selectAll}{kind === "jobs" ? "Job" : kind === "users" ? "User" : "Recruiter"}</span>
            <span>Status</span><span>{kind === "verification" ? "Company" : kind === "jobs" ? "Location" : "Role"}</span><span>Details</span>
        </div>
        <ul>{rows}</ul>
        <nav aria-label={`${directoryOptions[kind].title} pages`} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5">
            <p className="text-xs text-slate-500">{total ? `${(page - 1) * 20 + 1}–${Math.min(page * 20, total)} of ${formatCount(total)}` : "0 results"}</p>
            <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="size-8" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft /></Button>
                <span className="px-1 text-xs text-slate-600 tabular-nums">{page} / {last}</span>
                <Button variant="outline" size="icon" className="size-8" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)}><ChevronRight /></Button>
            </div>
        </nav>
    </>;
}

type BulkAction = "approve" | "reject" | "delete";

function BulkJobBar({ ids, onClear, onDone }: { ids: string[]; onClear: () => void; onDone: () => void }) {
    const [busy, setBusy] = useState<BulkAction>();
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const count = ids.length;
    const noun = count === 1 ? "job" : "jobs";

    async function run(action: BulkAction) {
        if (action === "delete" && !window.confirm(`Delete ${count} ${noun}? This cannot be undone.`)) return;
        if (action === "reject" && !reason.trim()) return toast.error("Enter a rejection reason");
        setBusy(action);
        try {
            const { data } = await moderationRequest<{ data: { updated: number; skipped: number } }>(
                "/jobs/bulk", "POST", { ids, action, reason: action === "reject" ? reason.trim() : undefined },
            );
            const verb = action === "approve" ? "approved" : action === "reject" ? "rejected" : "deleted";
            toast.success(`${data.updated} ${data.updated === 1 ? "job" : "jobs"} ${verb}`, {
                description: data.skipped
                    ? `${data.skipped} skipped: ${action === "delete" ? "candidate updates are still being sent" : "not waiting for review"}.`
                    : undefined,
            });
            setRejecting(false);
            setReason("");
            onDone();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(undefined);
        }
    }

    return <div role="region" aria-label="Bulk actions" className="flex flex-wrap items-center gap-2 border-t border-violet-100 bg-violet-50/70 px-4 py-2.5 sm:px-5">
        <p className="mr-auto text-sm font-semibold text-violet-900">{count} {noun} selected</p>
        {rejecting ? <>
            <Input autoFocus value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") void run("reject"); }}
                placeholder="Reason for rejecting (sent to recruiters)" aria-label="Rejection reason" className="h-8 w-full bg-white sm:w-72" />
            <Button size="sm" variant="destructive" disabled={!!busy || !reason.trim()} onClick={() => void run("reject")}>
                {busy === "reject" ? <Loader2 className="animate-spin" /> : <X />}Reject {count}
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setRejecting(false)}>Cancel</Button>
        </> : <>
            <Button size="sm" disabled={!!busy} onClick={() => void run("approve")} className="bg-violet-700 hover:bg-violet-800">
                {busy === "approve" ? <Loader2 className="animate-spin" /> : <Check />}Approve
            </Button>
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => setRejecting(true)}><X />Reject</Button>
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void run("delete")}
                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800">
                {busy === "delete" ? <Loader2 className="animate-spin" /> : <Trash2 />}Delete
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy} onClick={onClear}>Clear</Button>
        </>}
    </div>;
}

function DirectoryPanel({ kind, revision, open, initialFilter, onChanged }: {
    kind: Directory; revision: number; open: OpenRecord; initialFilter?: string; onChanged?: () => void;
}) {
    const options = directoryOptions[kind];
    const [page, setPage] = useState(1);
    const [filter, setFilter] = useState<string>(initialFilter ?? options.options[0][0]);
    const [access, setAccess] = useState("all");
    const [search, setSearch] = useState("");
    const [retry, setRetry] = useState(0);
    const path = kind === "jobs" ? "/jobs" : "/users";
    const params = new URLSearchParams({ page: String(page), search });
    if (kind === "jobs") params.set("status", filter);
    if (kind === "users") { params.set("role", filter); params.set("access", access); }
    if (kind === "verification") { params.set("role", "recruiter"); params.set("verification", filter); }
    const records = useModerationData<Results<Job | Account>>(`${path}?${params}`, revision + retry);
    const total = records?.data?.total ?? 0;

    // Job selection belongs to the current page of results; it clears itself when the list changes.
    const listKey = `${params}|${revision + retry}`;
    const [picked, setPicked] = useState<{ key: string; ids: string[] }>({ key: "", ids: [] });
    const selectable = kind === "jobs";
    const pageIds = selectable ? (records?.data?.data ?? []).map((item) => item._id) : [];
    const selectedIds = picked.key === listKey ? picked.ids.filter((id) => pageIds.includes(id)) : [];
    const toggle = (id: string, checked: boolean) => setPicked({
        key: listKey,
        ids: checked ? [...selectedIds, id] : selectedIds.filter((item) => item !== id),
    });
    // Featured changes made here, shown straight away while the list reloads.
    const [featured, setFeatured] = useState<Record<string, boolean>>({});
    const [featuring, setFeaturing] = useState<string>();
    async function toggleFeatured(job: Job) {
        const next = !(featured[job._id] ?? job.isFeatured ?? false);
        setFeaturing(job._id);
        try {
            await moderationRequest(`/jobs/${job._id}/featured`, "PATCH", { isFeatured: next });
            setFeatured((current) => ({ ...current, [job._id]: next }));
            toast.success(next ? `"${job.title}" is now featured` : `"${job.title}" is no longer featured`);
            if (filter === "featured") setRetry((value) => value + 1);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setFeaturing(undefined);
        }
    }
    const allSelected = pageIds.length > 0 && selectedIds.length === pageIds.length;
    const selectAll = selectable && pageIds.length > 0 ? <input type="checkbox" className={checkboxClass}
        aria-label={allSelected ? "Clear selection" : "Select all jobs on this page"}
        checked={allSelected}
        ref={(input) => { if (input) input.indeterminate = selectedIds.length > 0 && !allSelected; }}
        onChange={(event) => setPicked({ key: listKey, ids: event.target.checked ? pageIds : [] })} /> : undefined;
    const rows = records?.data?.data.map((item) => {
        if ("title" in item) {
            return <ResultRow key={item._id} primary={item.title} secondary={item.company?.name || (item.jobId ? "Imported listing" : item.recruiter?.email)}
                status={item.status} note={item.location || "Location unspecified"} action={item.status === "pending" ? "Review" : "View"}
                selected={selectedIds.includes(item._id)} onSelect={(checked) => toggle(item._id, checked)}
                extra={item.status === "published" ? <FeatureButton title={item.title} busy={featuring === item._id}
                    featured={featured[item._id] ?? item.isFeatured ?? false} onToggle={() => void toggleFeatured(item)} /> : undefined}
                onOpen={(event) => open({ kind: "job", id: item._id, title: item.title }, event.currentTarget)} />;
        }
        return <ResultRow key={item._id} primary={item.name || item.email} secondary={item.name ? item.email : undefined}
            status={kind === "verification" ? item.verificationStatus ?? "unsubmitted" : item.isBlocked ? "blocked" : item.isVerified ? "active" : "unverified"}
            note={kind === "verification" ? item.company?.name || "Company unspecified" : labels[item.role] ?? item.role}
            action={kind === "verification" && item.verificationStatus === "pending" ? "Review" : "View"}
            onOpen={(event) => open({ kind: kind === "verification" ? "verification" : "account", account: item }, event.currentTarget)} />;
    });

    return <section className={panelClass} aria-label={options.title}>
        <header className="space-y-3 px-4 py-4 sm:px-5">
            <h2 className="text-lg font-semibold tracking-tight text-slate-950">{options.title}</h2>
            <DirectoryFilters kind={kind} value={filter} access={access}
                onSearch={(value) => { setSearch(value); setPage(1); }}
                onFilter={(value) => { setFilter(value); setPage(1); }}
                onAccess={(value) => { setAccess(value); setPage(1); }} />
        </header>
        {records?.error ? <div className="space-y-3 border-t border-slate-100 p-5">
            <p role="alert" className="text-sm text-rose-800">{records.error}</p>
            <Button variant="outline" size="sm" onClick={() => setRetry(retry + 1)}>Retry</Button>
        </div> : !records ? <div className="space-y-4 border-t border-slate-100 p-5" role="status">
            <span className="sr-only">Loading {options.title.toLowerCase()}</span>
            {[1, 2, 3].map((row) => <Skeleton key={row} className="h-10 rounded-lg" />)}
        </div> : total === 0 ? <div className="border-t border-slate-100 px-5 py-10 text-center">
            <ListFilter className="mx-auto mb-2 size-5 text-slate-500" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800">No results</p>
            <p className="mt-1 text-sm text-slate-500">{kind === "jobs" && filter === "pending" && !search ? "The job review queue is clear." : "Try a different search or filter."}</p>
        </div> : <>
            {selectedIds.length > 0 && <BulkJobBar ids={selectedIds} onClear={() => setPicked({ key: listKey, ids: [] })}
                onDone={() => { setPicked({ key: "", ids: [] }); if (onChanged) onChanged(); else setRetry(retry + 1); }} />}
            <ResultsView kind={kind} rows={rows} page={records.data?.page ?? page} total={total} onPage={setPage} selectAll={selectAll} />
        </>}
    </section>;
}

export default function AdminDashboard() {
    const [tab, setTab] = useState<Tab>("overview");
    const [revision, setRevision] = useState(0);
    const [selection, setSelection] = useState<Selection>();
    const [jobFilter, setJobFilter] = useState<JobState>("pending");
    const returnFocus = useRef<HTMLButtonElement>(null);
    const navigation = useRef<HTMLDivElement>(null);
    const result = useModerationData<{ data: Summary }>("/dashboard", revision);
    const summary = result?.data?.data;
    const refresh = () => setRevision((value) => value + 1);
    // New job submitted or verification requested: reload counts and lists without a page reload.
    useLiveUpdates(["job", "system"], refresh);
    // Leave as soon as the admin session ends (logout here or in another tab).
    const sessionEnded = useAuthStore((state) => state.user !== undefined && state.user.role !== "admin");
    useEffect(() => {
        if (sessionEnded) window.location.replace("/login?next=%2Fadmin");
    }, [sessionEnded]);
    useEffect(() => useAuthStore.subscribe((state, previous) => {
        if (previous.user && !state.user) window.location.replace("/login?next=%2Fadmin");
    }), []);
    // Back/forward cache can restore this page after logout: reload so the auth check runs again.
    useEffect(() => {
        const onShow = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
        window.addEventListener("pageshow", onShow);
        return () => window.removeEventListener("pageshow", onShow);
    }, []);
    const go = (next: Tab, status: JobState = "pending") => {
        if (next === "jobs") setJobFilter(status);
        setTab(next);
        navigation.current?.scrollIntoView({ block: "start" });
    };
    const open: OpenRecord = (record, trigger) => {
        returnFocus.current = trigger;
        setSelection(record);
    };

    return <main className="min-h-screen bg-[#f7f7fb] pt-24 pb-14 text-slate-950 sm:pt-28">
        <div className="mx-auto max-w-[1240px] space-y-5 px-4 sm:px-7">
            <DashboardHeader summary={summary} go={go} />
            <Metrics summary={summary} go={go} />
            {result?.error && <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-800">
                <span>{result.error}</span><Button variant="outline" size="sm" onClick={refresh}>Retry</Button>
            </div>}
            <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="gap-4">
                <div ref={navigation} className="flex scroll-mt-24 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-2 py-1.5">
                    <TabsList aria-label="Admin sections" className="grid h-auto w-full grid-cols-3 justify-start gap-0.5 rounded-xl bg-white p-0 sm:flex sm:w-auto">
                        {tabs.map(({ name, label, icon: Icon }) => <TabsTrigger key={name} value={name}
                            className="h-10 gap-1 rounded-lg px-2 text-xs text-slate-600 data-[state=active]:border-transparent data-[state=active]:bg-violet-50 data-[state=active]:text-violet-800 data-[state=active]:shadow-none sm:gap-2 sm:px-3 sm:text-sm">
                            <Icon className="hidden sm:block" aria-hidden="true" />{label}
                        </TabsTrigger>)}
                    </TabsList>
                    <Button variant="ghost" size="sm" className="ml-auto text-slate-600" onClick={refresh}>
                        <RefreshCw className="size-3.5" />Refresh
                    </Button>
                </div>
                <TabsContent value="overview" className="space-y-4">
                    <Pipeline summary={summary} browse={(status) => go("jobs", status)} />
                    <DirectoryPanel kind="jobs" revision={revision} open={open} onChanged={refresh} />
                </TabsContent>
                <TabsContent value="jobs"><DirectoryPanel key={jobFilter} kind="jobs" initialFilter={jobFilter} revision={revision} open={open} onChanged={refresh} /></TabsContent>
                <TabsContent value="users"><DirectoryPanel kind="users" revision={revision} open={open} /></TabsContent>
                <TabsContent value="verification"><DirectoryPanel kind="verification" revision={revision} open={open} /></TabsContent>
                <TabsContent value="documents"><IdentityReview revision={revision} onChanged={refresh} /></TabsContent>
                <TabsContent value="subscriptions"><Subscriptions revision={revision} onChanged={refresh} /></TabsContent>
            </Tabs>
        </div>
        {selection && <RecordSheet selection={selection} onClose={() => setSelection(undefined)}
            onSaved={(message) => { toast.success(message); setSelection(undefined); refresh(); }}
            onRestoreFocus={() => {
                if (returnFocus.current?.isConnected) returnFocus.current.focus();
                else navigation.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')?.focus();
            }} />}
    </main>;
}
