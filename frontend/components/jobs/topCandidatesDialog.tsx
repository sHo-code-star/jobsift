"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { API_BASE_URL } from "@/lib/api";
import { BadgeCheck, LoaderCircle, MapPin, Send, Sparkles, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import JobMatchSummary from "./jobMatchSummary";

type TopCandidate = {
    _id: string;
    name?: string;
    profilePicture?: string;
    location?: string;
    experience?: string;
    isIdentityVerified?: boolean;
    hasApplied?: boolean;
    matchPercent: number;
    matchFactors?: { key: string; label: string; score: number; detail: string }[];
    matchedSkills?: string[];
    missingSkills?: string[];
};

/** Recruiters see the best-matching open-to-work candidates for a job and can invite them to apply. */
export default function TopCandidatesDialog({ job }: { job: { _id: string; title?: string } }) {
    const [open, setOpen] = useState(false);
    const [candidates, setCandidates] = useState<TopCandidate[]>();
    const [error, setError] = useState("");
    const [inviting, setInviting] = useState("");
    const [invited, setInvited] = useState<string[]>([]);

    async function load() {
        setCandidates(undefined);
        setError("");
        try {
            const res = await fetch(`${API_BASE_URL}/job/${job._id}/top-candidates`, { credentials: "include" });
            const result = await res.json();
            if (!res.ok) throw new Error(result?.message || "Couldn't load matches");
            setCandidates(result.data);
        } catch (err) {
            setError((err as Error).message);
        }
    }

    async function invite(candidate: TopCandidate) {
        setInviting(candidate._id);
        try {
            const res = await fetch(`${API_BASE_URL}/job/${job._id}/invite/${candidate._id}`, { method: "POST", credentials: "include" });
            const result = await res.json().catch(() => null);
            if (!res.ok && res.status !== 409) throw new Error(result?.message || "Couldn't send the invitation");
            setInvited((current) => [...current, candidate._id]);
            toast.success(res.status === 409 ? "Already invited" : `Invited ${candidate.name || "the candidate"} to apply`);
        } catch (err) {
            toast.error((err as Error).message);
        } finally {
            setInviting("");
        }
    }

    return (
        <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) void load(); }}>
            <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="h-9 rounded-lg border-violet-200 text-xs font-semibold text-violet-700 hover:bg-violet-50">
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />Top matches
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Best-matching candidates</DialogTitle>
                    <DialogDescription>
                        People open to work whose profile fits {job.title ? `“${job.title}”` : "this job"}, ranked by match score. Invite them to apply.
                    </DialogDescription>
                </DialogHeader>

                {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
                {!candidates && !error && <div className="grid place-items-center py-10"><LoaderCircle className="h-5 w-5 animate-spin text-violet-700" /></div>}
                {candidates?.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                        <UserRound className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                        No strong matches yet. Adding required skills to the job helps.
                    </div>
                )}

                <ul className="space-y-3">
                    {candidates?.map((candidate, index) => (
                        <li key={candidate._id} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-sm font-bold text-violet-700">
                                        #{index + 1}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                                            {candidate.name || "Candidate"}
                                            {candidate.isIdentityVerified && <BadgeCheck className="h-4 w-4 text-emerald-600" aria-label="Verified" />}
                                        </p>
                                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                                            {candidate.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{candidate.location}</span>}
                                            {candidate.experience && <span>{candidate.experience}</span>}
                                        </p>
                                    </div>
                                </div>
                                {candidate.hasApplied ? (
                                    <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">Already applied</span>
                                ) : (
                                    <Button type="button" size="sm" disabled={inviting === candidate._id || invited.includes(candidate._id)}
                                        onClick={() => void invite(candidate)} className="h-9 rounded-lg bg-violet-700 text-xs hover:bg-violet-800">
                                        {inviting === candidate._id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
                                        {invited.includes(candidate._id) ? "Invited" : "Invite to apply"}
                                    </Button>
                                )}
                            </div>
                            <div className="mt-3"><JobMatchSummary match={candidate} compact /></div>
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
