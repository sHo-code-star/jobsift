"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { moderationRequest } from "@/lib/moderation";

type Summary = { users: number; applications: number; byStatus: Record<string, number> };
type Page<T> = { data: T[]; total: number };
type Job = {
    _id: string; title: string; description: string; location?: string; url?: string;
    jobType?: string; employmentMode?: string; experienceLevel?: string; deadline?: string;
    company?: { name: string }; recruiter?: { name?: string; email: string };
    skillsRequired?: { name: string }[]; jobCategory?: { name: string }[];
};
type Account = {
    _id: string; name?: string; email: string; role: string; isBlocked?: boolean;
    company?: { name: string }; recruiterVerification?: { status: string; businessDocument?: string; businessReference?: string; nid?: string };
};

function Pagination({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
    const last = Math.max(1, Math.ceil(total / 20));
    return <div className="flex items-center justify-end gap-3">
        <Button variant="outline" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</Button>
        <span>Page {page} of {last}</span>
        <Button variant="outline" disabled={page >= last} onClick={() => onChange(page + 1)}>Next</Button>
    </div>;
}

export default function AdminPage() {
    const [summary, setSummary] = useState<Summary>();
    const [jobs, setJobs] = useState<Page<Job>>({ data: [], total: 0 });
    const [users, setUsers] = useState<Page<Account>>({ data: [], total: 0 });
    const [jobPage, setJobPage] = useState(1);
    const [userPage, setUserPage] = useState(1);
    const [reasons, setReasons] = useState<Record<string, string>>({});
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const refresh = useCallback(async () => {
        const [counts, pending, accounts] = await Promise.all([
            moderationRequest<{ data: Summary }>("/dashboard"),
            moderationRequest<Page<Job>>(`/jobs?page=${jobPage}`),
            moderationRequest<Page<Account>>(`/users?page=${userPage}`),
        ]);
        if (!pending.data.length && jobPage > 1) setJobPage(jobPage - 1);
        setSummary(counts.data);
        setJobs(pending);
        setUsers(accounts);
    }, [jobPage, userPage]);
    useEffect(() => { void refresh().catch((err: Error) => setError(err.message)); }, [refresh]);

    async function decide(path: string, body: object) {
        setBusy(true);
        setError("");
        try {
            await moderationRequest(path, "PATCH", body);
            await refresh();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    const reasonInput = (id: string) => (
        <input aria-label="Rejection reason" placeholder="Reason required to reject" maxLength={500}
            className="w-full rounded-md border px-3 py-2" value={reasons[id] || ""}
            onChange={(event) => setReasons({ ...reasons, [id]: event.target.value })} />
    );

    return <main className="mx-auto max-w-6xl space-y-8 px-5 pb-12 pt-28">
        <h1 className="text-3xl font-semibold">Admin dashboard</h1>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-red-800">{error}</p>}
        {!summary ? <p>{error ? "Dashboard unavailable" : "Loading dashboard…"}</p> : <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {Object.entries({ users: summary.users, applications: summary.applications, ...summary.byStatus }).map(([label, value]) => (
                    <div key={label} className="rounded-lg border p-4">
                        <dt className="capitalize text-muted-foreground">{label}</dt>
                        <dd className="text-2xl font-semibold">{value}</dd>
                    </div>
                ))}
            </dl>
            <section className="space-y-4">
                <h2 className="text-xl font-semibold">Jobs awaiting review</h2>
                {jobs.data.length === 0 && <p>No jobs await review.</p>}
                {jobs.data.map((job) => <article key={job._id} className="space-y-3 rounded-lg border p-4">
                    <h3 className="font-semibold">{job.title}</h3>
                    <p className="text-sm text-muted-foreground">{[job.company?.name, job.location, job.jobType, job.employmentMode, job.experienceLevel, job.recruiter?.email].filter(Boolean).join(" • ")}</p>
                    {job.url && /^https?:\/\//i.test(job.url) && <a className="underline" href={job.url} target="_blank" rel="noreferrer">Original listing</a>}
                    {job.deadline && <p>Deadline {new Date(job.deadline).toLocaleDateString()}</p>}
                    {job.skillsRequired?.length ? <p>Skills: {job.skillsRequired.map((skill) => skill.name).join(", ")}</p> : null}
                    <p className="max-h-56 overflow-auto whitespace-pre-wrap text-sm">{job.description.replace(/<[^>]*>/g, " ")}</p>
                    {reasonInput(job._id)}
                    <div className="flex gap-2">
                        <Button disabled={busy} onClick={() => void decide(`/jobs/${job._id}`, { status: "published" })}>Approve job</Button>
                        <Button variant="destructive" disabled={busy || !reasons[job._id]?.trim()} onClick={() => void decide(`/jobs/${job._id}`, { status: "rejected", reason: reasons[job._id] })}>Reject job</Button>
                    </div>
                </article>)}
                <Pagination page={jobPage} total={jobs.total} onChange={setJobPage} />
            </section>
            <section className="space-y-4">
                <h2 className="text-xl font-semibold">Users and recruiter verification</h2>
                {users.data.map((user) => <article key={user._id} className="space-y-3 rounded-lg border p-4">
                    <h3 className="font-semibold">{user.name || user.email}</h3>
                    <p className="text-sm text-muted-foreground">{user.email} · {user.role} · {user.isBlocked ? "Blocked" : "Active"}{user.company?.name && ` · ${user.company.name}`}</p>
                    {user.role !== "admin" && <Button size="sm" variant="outline" disabled={busy}
                        onClick={() => void decide(`/users/${user._id}/block`, { isBlocked: !user.isBlocked })}>{user.isBlocked ? "Unblock" : "Block"} user</Button>}
                    {user.role === "recruiter" && <p>Recruiter verification: {user.recruiterVerification?.status ?? "unsubmitted"}</p>}
                    {user.recruiterVerification?.status === "pending" && <>
                        <p>{user.recruiterVerification.businessDocument === "tin" ? "Company TIN" : "Trade licence"}: {user.recruiterVerification.businessReference}</p>
                        <p>Recruiter NID: {user.recruiterVerification.nid}</p>
                        <p className="text-sm text-muted-foreground">Check both references against the original records before verifying.</p>
                        {reasonInput(user._id)}
                        <div className="flex gap-2">
                            <Button disabled={busy} onClick={() => void decide(`/users/${user._id}/verification`, { status: "verified" })}>Verify recruiter</Button>
                            <Button variant="destructive" disabled={busy || !reasons[user._id]?.trim()} onClick={() => void decide(`/users/${user._id}/verification`, { status: "rejected", reason: reasons[user._id] })}>Reject verification</Button>
                        </div>
                    </>}
                </article>)}
                <Pagination page={userPage} total={users.total} onChange={setUserPage} />
            </section>
        </>}
    </main>;
}