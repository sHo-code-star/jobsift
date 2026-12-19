import { useEffect, useState } from "react";
import { moderationRequest } from "@/lib/moderation";

export const jobStates = ["draft", "pending", "published", "rejected"] as const;
export type JobState = typeof jobStates[number];
export type VerificationState = "unsubmitted" | "pending" | "verified" | "rejected";
export type Summary = { users: number; applications: number; byStatus: Record<JobState, number>; pendingVerifications: number; pendingDocuments?: number; subscribers?: number };
export type Results<T> = { data: T[]; total: number; page: number };
export type Job = {
    _id: string; title: string; status: JobState; description: string; revision: number;
    location?: string; url?: string; jobId?: number; jobType?: string;
    employmentMode?: string; experienceLevel?: string; deadline?: string; createdAt?: string;
    company?: { name: string }; recruiter?: { name?: string; email: string };
    skillsRequired?: { name: string }[]; jobCategory?: { name: string }[];
    salaryRange?: { min?: number; max?: number; currency?: "BDT" | "USD" }; rejectionReason?: string; isFeatured?: boolean;
};
export type Account = {
    _id: string; name?: string; email: string; role: "admin" | "candidate" | "recruiter";
    isBlocked?: boolean; isVerified?: boolean; createdAt?: string;
    company?: { name: string }; verificationStatus?: VerificationState;
};
export type Verification = {
    status: VerificationState; businessDocument?: string; businessReference?: string; nid?: string; reason?: string;
};
export type Selection = { kind: "job"; title: string; id: string } | { kind: "account" | "verification"; account: Account };

export const labels: Record<string, string> = {
    draft: "Draft", pending: "Pending review", published: "Published", rejected: "Rejected",
    unsubmitted: "Unsubmitted", verified: "Verified", unverified: "Unverified", active: "Active", blocked: "Blocked",
    candidate: "Candidate", recruiter: "Recruiter", admin: "Admin",
};

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export function dateLabel(value?: string) {
    const date = value ? new Date(value) : null;
    return date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : "—";
}

export function useModerationData<T>(path: string, revision: number) {
    type Result = { path: string; revision: number; data?: T; error?: string };
    const [result, setResult] = useState<Result>();
    useEffect(() => {
        const controller = new AbortController();
        moderationRequest<T>(path, "GET", undefined, controller.signal).then(
            (data) => {
                if (!controller.signal.aborted) setResult({ path, revision, data });
            },
            (error: Error) => {
                if (!controller.signal.aborted) setResult({ path, revision, error: error.message });
            }
        );
        return () => controller.abort();
    }, [path, revision]);
    return result?.path === path && result.revision === revision ? result : undefined;
}