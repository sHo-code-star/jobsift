"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { moderationRequest } from "@/lib/moderation";
import { cn } from "@/lib/utils";
import {
    AlarmClock, Ban, BookOpen, CalendarPlus, ChevronLeft, ChevronRight, Crown, Loader2, Mic, Receipt, Search, Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { dateLabel } from "./admin-data";

type Status = "active" | "expiring" | "expired" | "none";
type Feature = "interviews" | "learning";
type Access = {
    interviews: { active: boolean; until: string | null; usedThisMonth: number; monthlyLimit: number };
    learning: { active: boolean; until: string | null; practiceUsedThisMonth: number; practiceMonthlyLimit: number };
};
type Subscriber = { _id: string; name?: string; email: string; status: Status; access: Access; totalSpent: number; lastPaidAt: string | null };
type PaymentRow = {
    _id: string; tranId: string; planName: string; amount: number; status: string; method?: string; provider?: string;
    paidAt?: string; createdAt: string; failureReason?: string; user?: { name?: string; email?: string };
};
type Event = {
    _id: string; action: "purchased" | "extended" | "cancelled" | "ending-soon" | "expired"; features: Feature[];
    plan?: string; tranId?: string; amount?: number; days?: number; until?: string; reason?: string;
    by?: { name?: string; email?: string } | null; createdAt: string;
};
type Detail = Subscriber & { joinedAt?: string; payments: PaymentRow[]; events: Event[] };
type Summary = {
    active: number; interviews: number; learning: number; expiring: number; expired: number; pendingCheckouts: number;
    revenue: { total: number; thisMonth: number; payments: number; paymentsThisMonth: number }; reminderDays: number;
};

const panelClass = "min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_18px_rgba(34,28,61,0.04)]";
const taka = (value: number) => `৳${new Intl.NumberFormat("en").format(value)}`;
const statusStyle: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    expiring: "bg-amber-50 text-amber-800 ring-amber-100",
    expired: "bg-slate-100 text-slate-600 ring-slate-200",
    none: "bg-slate-100 text-slate-600 ring-slate-200",
    paid: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    pending: "bg-blue-50 text-blue-700 ring-blue-100",
    failed: "bg-rose-50 text-rose-700 ring-rose-100",
    cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};
const statusLabel: Record<string, string> = { active: "Active", expiring: "Ending soon", expired: "Expired", none: "No plan" };
const eventText: Record<Event["action"], string> = {
    purchased: "Bought", extended: "Extended by admin", cancelled: "Cancelled by admin",
    "ending-soon": "Reminder sent: ending soon", expired: "Ended automatically",
};
const featureLabel = (features: Feature[]) => features.map((feature) => (feature === "interviews" ? "Interview Pro" : "Learning Pro")).join(" + ");

function Pill({ value, label }: { value: string; label?: string }) {
    return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset", statusStyle[value] ?? statusStyle.none)}>
        {label ?? statusLabel[value] ?? value}
    </span>;
}

function Pass({ icon: Icon, name, active, until }: { icon: typeof Mic; name: string; active: boolean; until: string | null }) {
    if (!until) return null;
    return <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs", active ? "bg-violet-50 text-violet-800" : "bg-slate-100 text-slate-500 line-through")}>
        <Icon className="size-3" aria-hidden="true" />{name} · {dateLabel(until)}
    </span>;
}

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
    const last = Math.max(1, Math.ceil(total / 20));
    if (last === 1) return null;
    return <div className="flex items-center justify-end gap-1 border-t border-slate-100 px-4 py-2.5">
        <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
        <span className="px-1 text-xs text-slate-600 tabular-nums">{page} / {last}</span>
        <Button variant="ghost" size="sm" disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight /></Button>
    </div>;
}

function Metrics({ summary }: { summary?: Summary }) {
    const cards = [
        { label: "Active subscribers", value: summary?.active, note: summary ? `${summary.interviews} interview · ${summary.learning} learning` : "", icon: Crown, tone: "bg-amber-50 text-amber-700" },
        { label: "Ending in 7 days", value: summary?.expiring, note: summary ? `Reminder sent ${summary.reminderDays} days before` : "", icon: AlarmClock, tone: "bg-blue-50 text-blue-700" },
        { label: "Revenue this month", value: summary ? taka(summary.revenue.thisMonth) : undefined, note: summary ? `${summary.revenue.paymentsThisMonth} payments · test mode` : "", icon: Wallet, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Expired plans", value: summary?.expired, note: summary ? `${taka(summary.revenue.total)} total from ${summary.revenue.payments} payments` : "", icon: Receipt, tone: "bg-slate-100 text-slate-600" },
    ];
    return <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ label, value, note, icon: Icon, tone }) => <div key={label} className={cn(panelClass, "space-y-3 p-4 sm:p-5")}>
            <span className={cn("grid size-9 place-items-center rounded-lg", tone)}><Icon className="size-4" aria-hidden="true" /></span>
            <div>
                <dt className="text-xs font-medium text-slate-600 sm:text-sm">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">{value ?? "—"}</dd>
                <p className="mt-1 text-xs text-slate-500">{note}</p>
            </div>
        </div>)}
    </dl>;
}

/** Cancel or extend one candidate's plan, with their payments and plan history. */
function SubscriberSheet({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
    const [detail, setDetail] = useState<Detail>();
    const [error, setError] = useState("");
    const [action, setAction] = useState<"extend" | "cancel">("extend");
    const [feature, setFeature] = useState<Feature | "all">("all");
    const [days, setDays] = useState("7");
    const [reason, setReason] = useState("");
    const [formError, setFormError] = useState("");
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => {
        moderationRequest<{ data: Detail }>(`/subscriptions/${id}`).then((result) => setDetail(result.data), (err: Error) => setError(err.message));
    }, [id]);
    useEffect(() => {
        const first = setTimeout(load, 0);
        return () => clearTimeout(first);
    }, [load]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (reason.trim().length < 3) return setFormError("Write a short reason. The candidate will see it.");
        const dayCount = Number(days);
        if (action === "extend" && (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 90)) return setFormError("Days must be from 1 to 90.");
        if (action === "cancel" && !window.confirm("Cancel this plan now? The candidate loses access straight away.")) return;
        setBusy(true);
        setFormError("");
        try {
            await moderationRequest(`/subscriptions/${id}/${action}`, "POST", action === "extend" ? { feature, days: dayCount, reason } : { feature, reason });
            toast.success(action === "extend" ? `Added ${dayCount} days` : "Plan cancelled");
            setReason("");
            load();
            onChanged();
        } catch (err) {
            setFormError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
        <SheetContent className="z-[70] flex h-dvh w-full flex-col gap-0 overflow-y-auto sm:max-w-[36rem]">
            <SheetHeader className="border-b border-slate-100 px-5 pt-6 pb-5 sm:px-7">
                <SheetDescription className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">Subscription</SheetDescription>
                <SheetTitle className="pr-6 text-xl tracking-tight">{detail?.name || detail?.email || "Loading…"}</SheetTitle>
                {detail ? <p className="text-sm text-slate-500">{detail.email} · joined {dateLabel(detail.joinedAt)}</p> : null}
            </SheetHeader>
            {error ? <p role="alert" className="m-6 text-sm text-rose-700">{error}</p> : !detail ? (
                <div className="flex flex-1 items-center justify-center"><Loader2 className="size-6 animate-spin text-violet-700" /></div>
            ) : <div className="space-y-7 px-5 py-6 sm:px-7">
                <section className="grid gap-3 sm:grid-cols-2">
                    {([
                        ["interviews", "Interview Pro", Mic, `${detail.access.interviews.usedThisMonth}/${detail.access.interviews.monthlyLimit} interviews this month`],
                        ["learning", "Learning Pro", BookOpen, `${detail.access.learning.practiceUsedThisMonth}/${detail.access.learning.practiceMonthlyLimit} practice sets this month`],
                    ] as const).map(([key, name, Icon, usage]) => {
                        const pass = detail.access[key];
                        return <div key={key} className="rounded-xl border border-slate-200 p-4">
                            <p className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                                <span className="flex items-center gap-1.5"><Icon className="size-4 text-violet-700" />{name}</span>
                                <Pill value={pass.active ? "active" : pass.until ? "expired" : "none"} />
                            </p>
                            <p className="mt-2 text-xs text-slate-500">{pass.until ? `${pass.active ? "Ends" : "Ended"} ${dateLabel(pass.until)}` : "Never bought"}</p>
                            {pass.active ? <p className="mt-1 text-xs text-slate-500">{usage}</p> : null}
                        </div>;
                    })}
                </section>

                <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div className="flex gap-1 rounded-lg bg-white p-1 ring-1 ring-slate-200">
                        {([["extend", "Extend", CalendarPlus], ["cancel", "Cancel plan", Ban]] as const).map(([value, label, Icon]) =>
                            <button key={value} type="button" aria-pressed={action === value} onClick={() => { setAction(value); setFormError(""); }}
                                className={cn("flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-medium",
                                    action === value ? (value === "cancel" ? "bg-rose-50 text-rose-700" : "bg-violet-50 text-violet-800") : "text-slate-600")}>
                                <Icon className="size-3.5" />{label}
                            </button>)}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <label className="text-sm">
                            <span className="mb-1 block text-xs font-medium text-slate-600">Pass</span>
                            <select value={feature} onChange={(event) => setFeature(event.target.value as Feature | "all")}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm">
                                <option value="all">Both passes</option>
                                <option value="interviews">Interview Pro</option>
                                <option value="learning">Learning Pro</option>
                            </select>
                        </label>
                        {action === "extend" ? <label className="text-sm">
                            <span className="mb-1 block text-xs font-medium text-slate-600">Days to add</span>
                            <Input type="number" min={1} max={90} value={days} onChange={(event) => { setDays(event.target.value); setFormError(""); }} className="h-9 w-28 bg-white" />
                        </label> : null}
                    </div>
                    <label className="block text-sm">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Reason (shown to the candidate)</span>
                        <Input value={reason} maxLength={300} onChange={(event) => { setReason(event.target.value); setFormError(""); }}
                            placeholder={action === "extend" ? "e.g. Sorry for the outage on 18 Dec" : "e.g. Refund requested by the candidate"} className="bg-white" />
                    </label>
                    {formError ? <p className="text-sm text-rose-700">{formError}</p> : null}
                    <Button type="submit" disabled={busy} variant={action === "cancel" ? "destructive" : "default"} className="w-full">
                        {busy ? <Loader2 className="animate-spin" /> : null}{action === "extend" ? "Add days" : "Cancel plan now"}
                    </Button>
                </form>

                <section>
                    <h3 className="text-sm font-semibold text-slate-900">Payments</h3>
                    {detail.payments.length === 0 ? <p className="mt-2 text-sm text-slate-500">No payments.</p> :
                        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                            {detail.payments.map((payment) => <li key={payment._id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                                <div className="min-w-0">
                                    <p className="font-medium text-slate-900">{payment.planName} · {taka(payment.amount)}</p>
                                    <p className="truncate text-xs text-slate-500">{dateLabel(payment.paidAt ?? payment.createdAt)} · {payment.tranId}{payment.method ? ` · ${payment.method}` : ""}</p>
                                </div>
                                <Pill value={payment.status} label={payment.status} />
                            </li>)}
                        </ul>}
                </section>

                <section>
                    <h3 className="text-sm font-semibold text-slate-900">History</h3>
                    {detail.events.length === 0 ? <p className="mt-2 text-sm text-slate-500">Nothing yet.</p> :
                        <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                            {detail.events.map((event) => <li key={event._id} className="relative text-sm">
                                <span className={cn("absolute top-1.5 -left-[1.3rem] size-2 rounded-full",
                                    event.action === "cancelled" ? "bg-rose-500" : event.action === "expired" ? "bg-slate-400" : event.action === "ending-soon" ? "bg-amber-400" : "bg-violet-600")} />
                                <p className="font-medium text-slate-900">
                                    {eventText[event.action]}: {event.plan ?? featureLabel(event.features)}
                                    {event.days ? ` (+${event.days} days)` : ""}{event.amount ? ` · ${taka(event.amount)}` : ""}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {new Date(event.createdAt).toLocaleString("en-GB")}
                                    {event.until ? ` · until ${dateLabel(event.until)}` : ""}
                                    {event.by ? ` · by ${event.by.name || event.by.email}` : event.action === "purchased" ? "" : " · automatic"}
                                </p>
                                {event.reason ? <p className="mt-0.5 text-xs text-slate-600">“{event.reason}”</p> : null}
                            </li>)}
                        </ol>}
                </section>
            </div>}
        </SheetContent>
    </Sheet>;
}

/** The admin "Subscriptions" tab: Pro plan numbers, subscribers and payments. */
export default function Subscriptions({ revision, onChanged }: { revision: number; onChanged: () => void }) {
    const [view, setView] = useState<"subscribers" | "payments">("subscribers");
    const [summary, setSummary] = useState<Summary>();
    const [status, setStatus] = useState("active");
    const [paymentStatus, setPaymentStatus] = useState("all");
    const [query, setQuery] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState<{ data: (Subscriber | PaymentRow)[]; total: number; page: number }>();
    const [error, setError] = useState("");
    const [open, setOpen] = useState<string>();
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        moderationRequest<{ data: Summary }>("/subscriptions/summary").then((result) => { if (active) setSummary(result.data); }, () => undefined);
        return () => { active = false; };
    }, [revision, reload]);

    useEffect(() => {
        let active = true;
        const params = new URLSearchParams({ page: String(page), status: view === "subscribers" ? status : paymentStatus });
        if (search) params.set("search", search);
        moderationRequest<{ data: (Subscriber | PaymentRow)[]; total: number; page: number }>(
            `/subscriptions${view === "payments" ? "/payments" : ""}?${params}`,
        ).then((result) => { if (active) { setRows(result); setError(""); } }, (err: Error) => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [view, status, paymentStatus, search, page, revision, reload]);

    const changed = () => { setReload((value) => value + 1); onChanged(); };
    const filters = view === "subscribers"
        ? [["active", "Active"], ["expiring", "Ending soon"], ["expired", "Expired"], ["all", "All"]]
        : [["all", "All"], ["paid", "Paid"], ["pending", "Pending"], ["failed", "Failed"], ["cancelled", "Cancelled"], ["expired", "Timed out"]];
    const current = view === "subscribers" ? status : paymentStatus;

    return <div className="space-y-4">
        <Metrics summary={summary} />
        <section className={panelClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                    {(["subscribers", "payments"] as const).map((value) => <button key={value} type="button" aria-pressed={view === value}
                        onClick={() => { setView(value); setPage(1); setRows(undefined); }}
                        className={cn("h-8 rounded-md px-3 text-sm font-medium capitalize", view === value ? "bg-white text-violet-800 shadow-sm" : "text-slate-600")}>
                        {value}
                    </button>)}
                </div>
                <form className="relative w-full sm:w-72" onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}>
                    <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={view === "subscribers" ? "Search name or e-mail" : "Search transaction or e-mail"} className="pl-8" aria-label="Search" />
                </form>
                <div className="flex w-full flex-wrap gap-1.5">
                    {filters.map(([value, label]) => <button key={value} type="button" aria-pressed={current === value}
                        onClick={() => { if (view === "subscribers") setStatus(value); else setPaymentStatus(value); setPage(1); }}
                        className={cn("h-8 rounded-full border px-3 text-xs font-medium", current === value ? "border-violet-200 bg-violet-50 text-violet-800" : "border-slate-200 text-slate-600 hover:bg-slate-50")}>
                        {label}
                    </button>)}
                </div>
            </div>

            {error ? <p role="alert" className="p-5 text-sm text-rose-700">{error}</p> : !rows ? (
                <div className="flex h-40 items-center justify-center"><Loader2 className="size-5 animate-spin text-violet-700" /></div>
            ) : rows.data.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">Nothing here yet.</p> : view === "subscribers" ? (
                <ul className="divide-y divide-slate-100">
                    {(rows.data as Subscriber[]).map((row) => <li key={row._id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">{row.name || row.email}</p>
                            <p className="truncate text-xs text-slate-500">{row.email}</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                <Pass icon={Mic} name="Interview" active={row.access.interviews.active} until={row.access.interviews.until} />
                                <Pass icon={BookOpen} name="Learning" active={row.access.learning.active} until={row.access.learning.until} />
                            </div>
                        </div>
                        <div className="text-right text-xs text-slate-500">
                            <p className="font-semibold text-slate-900">{taka(row.totalSpent)}</p>
                            <p>{row.lastPaidAt ? `last paid ${dateLabel(row.lastPaidAt)}` : "no payments"}</p>
                        </div>
                        <Pill value={row.status} />
                        <Button size="sm" variant="outline" onClick={() => setOpen(row._id)}>Manage</Button>
                    </li>)}
                </ul>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                        <thead><tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                            <th className="px-4 py-2 font-medium">Customer</th><th className="px-4 py-2 font-medium">Plan</th>
                            <th className="px-4 py-2 font-medium">Amount</th><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium">Status</th>
                        </tr></thead>
                        <tbody className="divide-y divide-slate-100">
                            {(rows.data as PaymentRow[]).map((row) => <tr key={row._id}>
                                <td className="px-4 py-2.5"><p className="font-medium text-slate-900">{row.user?.name || row.user?.email || "Deleted user"}</p>
                                    <p className="text-xs text-slate-500">{row.tranId}</p></td>
                                <td className="px-4 py-2.5 text-slate-700">{row.planName}<p className="text-xs text-slate-500">{row.method ?? row.provider}</p></td>
                                <td className="px-4 py-2.5 font-semibold text-slate-900 tabular-nums">{taka(row.amount)}</td>
                                <td className="px-4 py-2.5 text-slate-600">{dateLabel(row.paidAt ?? row.createdAt)}</td>
                                <td className="px-4 py-2.5"><Pill value={row.status} label={row.status === "expired" ? "timed out" : row.status} />
                                    {row.failureReason ? <p className="mt-0.5 text-xs text-slate-500">{row.failureReason}</p> : null}</td>
                            </tr>)}
                        </tbody>
                    </table>
                </div>
            )}
            {rows ? <Pager page={rows.page} total={rows.total} onPage={setPage} /> : null}
        </section>
        {open ? <SubscriberSheet id={open} onClose={() => setOpen(undefined)} onChanged={changed} /> : null}
    </div>;
}
