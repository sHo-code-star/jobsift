import request from "supertest";
import { vi } from "vitest";
import { app } from "../src/app";
import transporter from "../src/libs/transporter";
import Company from "../src/models/company.model";
import Job from "../src/models/job.model";
import User from "../src/models/user.model";

export const PASSWORD = "Password123!";

type Role = "candidate" | "recruiter" | "admin";

let counter = 0;

// A verified, active account straight in the database.
export async function createAccount(role: Role, overrides: Record<string, unknown> = {}) {
    counter += 1;
    const company =
        role === "recruiter" ? await Company.create({ name: `Test Company ${counter}` }) : undefined;
    return User.create({
        name: `Test ${role} ${counter}`,
        email: `${role}${counter}@example.com`,
        password: PASSWORD,
        role,
        isVerified: true,
        ...(company ? { company: company._id } : {}),
        // Most tests need an account with legal documents: recruiters have submitted
        // theirs, and candidates have been approved (they need approval to apply).
        ...(role !== "admin" ? {
            ...(role === "candidate" ? { isIdentityVerified: true } : {}),
            identityVerification: {
                status: role === "candidate" ? "verified" : "pending",
                documents: [{ kind: "nid", publicId: `test/nid-${counter}`, resourceType: "image", format: "jpg" }],
                submittedAt: new Date(),
            },
        } : {}),
        ...overrides,
    });
}

// A supertest agent that keeps the login cookies.
export async function signIn(email: string, password = PASSWORD) {
    const agent = request.agent(app);
    const res = await agent.post("/auth/login").send({ email, password });
    if (res.status !== 200) throw new Error(`Login failed: ${res.status} ${res.body.message}`);
    return agent;
}

export function inDays(days: number) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

// A complete job body that can be submitted for review.
export function jobBody(companyId: unknown, overrides: Record<string, unknown> = {}) {
    return {
        title: "Backend Developer",
        description: "<p>Build and maintain our Node.js APIs.</p>",
        jobType: "full-time",
        employmentMode: "Remote",
        location: "Sylhet, Bangladesh",
        salaryRange: { min: 30000, max: 50000, currency: "BDT" },
        experienceLevel: "mid",
        company: String(companyId),
        skillsRequired: [new Job()._id.toString()],
        jobCategory: [new Job()._id.toString()],
        deadline: inDays(14),
        isDraft: false,
        ...overrides,
    };
}

// A job that an admin has already approved.
export async function createPublishedJob(
    recruiter: { _id: unknown; company?: unknown },
    overrides: Record<string, unknown> = {}
) {
    return Job.create({
        title: "Published Job",
        description: "A job candidates can apply to.",
        jobType: "full-time",
        employmentMode: "Remote",
        location: "Dhaka",
        experienceLevel: "entry",
        recruiter: recruiter._id,
        company: recruiter.company,
        skillsRequired: [new Job()._id],
        jobCategory: [new Job()._id],
        deadline: new Date(inDays(14)),
        status: "published",
        isPublished: true,
        isDraft: false,
        isActive: true,
        ...overrides,
    });
}

export const sentEmails = () =>
    vi.mocked(transporter.sendMail).mock.calls.map(([mail]) => mail as { to: string; subject: string; html: string });

// Retries check until it gives a truthy value (for work the API finishes after replying).
export async function waitFor<T>(
    check: () => T,
    timeoutMs = 5000
): Promise<Exclude<Awaited<T>, false | null | undefined>> {
    const started = Date.now();
    for (;;) {
        const result = await check();
        if (result) return result as Exclude<Awaited<T>, false | null | undefined>;
        if (Date.now() - started > timeoutMs) throw new Error("Timed out waiting for condition");
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
}

export { app, request };