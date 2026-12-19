import { describe, expect, it, vi } from "vitest";
import redis from "../src/libs/redis";
import cloudinary from "../src/config/cloudinary";
import Conversation from "../src/models/conversation.model";
import Job from "../src/models/job.model";
import Message from "../src/models/message.model";
import { app, createAccount, createPublishedJob, request, sentEmails, signIn, waitFor } from "./helpers";

cloudinary.config({ cloud_name: "test", api_key: "key", api_secret: "secret" });
vi.spyOn(cloudinary.uploader, "upload_stream").mockImplementation(((
    options: { folder?: string; resource_type?: string },
    callback: (error: unknown, result: unknown) => void
) => ({ end: () => callback(undefined, { public_id: `${options.folder}/f-${Math.random()}`, resource_type: options.resource_type ?? "raw" }) })) as never);
const pdf = Buffer.from("%PDF-1.4\n");

describe("emails", () => {
    it("welcomes a new account once its email is verified", async () => {
        await request(app).post("/auth/create-user").send({ role: "candidate", name: "Mina", email: "mina@example.com", password: "Password123!" });
        const otp = await redis.get("otp:mina@example.com");
        expect((await request(app).post("/auth/verify-user").send({ email: "mina@example.com", otp })).status).toBe(200);
        const welcome = await waitFor(() => sentEmails().find((mail) => mail.to === "mina@example.com" && mail.subject === "Welcome to JobSift"));
        expect(welcome.html).toContain("Explore jobs");
    });

    it("confirms an application to the candidate by email", async () => {
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate");
        const job = await createPublishedJob(recruiter);
        const agent = await signIn(candidate.email);
        expect((await agent.post(`/job/apply/${job._id}`).send({ resume: "https://example.com/cv.pdf" })).status).toBe(200);
        const mail = await waitFor(() => sentEmails().find((item) => item.to === candidate.email && item.subject.startsWith("Application sent")));
        expect(mail.html).toContain(job.title);
    });

    it("tells people by email when their documents are approved or rejected", async () => {
        const admin = await createAccount("admin");
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate", {
            isIdentityVerified: false,
            identityVerification: { status: "pending", documents: [{ kind: "nid", publicId: "t/n", resourceType: "image", format: "jpg" }] },
        });
        const adminAgent = await signIn(admin.email);
        await adminAgent.patch(`/admin/users/${recruiter._id}/identity`).send({ status: "verified" });
        await adminAgent.patch(`/admin/users/${candidate._id}/identity`).send({ status: "rejected", reason: "Blurry photo" });

        const approved = await waitFor(() => sentEmails().find((mail) => mail.to === recruiter.email && mail.subject.includes("approved")));
        expect(approved.html).toContain("Verified badge");
        const rejected = await waitFor(() => sentEmails().find((mail) => mail.to === candidate.email && mail.subject.includes("another look")));
        expect(rejected.html).toContain("Blurry photo");
    });
});

async function approvedApplication() {
    const recruiter = await createAccount("recruiter");
    const candidate = await createAccount("candidate");
    const job = await createPublishedJob(recruiter);
    const candidateAgent = await signIn(candidate.email);
    await candidateAgent.post(`/job/apply/${job._id}`).send({ resume: "https://example.com/cv.pdf" });
    const applicationId = String(((await Job.findById(job._id).lean())?.applicants?.[0] as { _id?: unknown } | undefined)?._id);
    const recruiterAgent = await signIn(recruiter.email);
    const res = await recruiterAgent.patch(`/job/${job._id}/applicants/${applicationId}/status`).send({ status: "hired" });
    expect(res.status).toBe(200);
    const conversation = await waitFor(() => Conversation.findOne({ job: job._id, candidate: candidate._id }).lean());
    return { job, recruiter, candidate, candidateAgent, recruiterAgent, conversation };
}

describe("approval message and reply rules", () => {
    it("posts an automated approval note to the candidate's inbox", async () => {
        const { conversation, candidateAgent } = await approvedApplication();
        const note = await waitFor(() => Message.findOne({ conversation: conversation!._id, kind: "system" }).lean());
        expect(note?.content).toMatch(/has been approved\. The recruiter will contact you shortly/);

        const list = await candidateAgent.get("/chat/conversations");
        expect(list.body.data[0]).toMatchObject({ candidateCanReply: false });
    });

    it("lets the candidate reply only after the recruiter writes", async () => {
        const { conversation, candidateAgent, recruiterAgent } = await approvedApplication();
        const url = `/chat/conversations/${conversation!._id}/files`;

        const blocked = await candidateAgent.post(url).attach("file", pdf, { filename: "cv.pdf", contentType: "application/pdf" });
        expect(blocked.status).toBe(403);
        expect(blocked.body.message).toMatch(/once the recruiter sends you a message/);

        const recruiterFile = await recruiterAgent.post(url).attach("file", pdf, { filename: "offer.pdf", contentType: "application/pdf" });
        expect(recruiterFile.status).toBe(201);

        const allowed = await candidateAgent.post(url).attach("file", pdf, { filename: "signed.pdf", contentType: "application/pdf" });
        expect(allowed.status).toBe(201);
        expect((await candidateAgent.get("/chat/conversations")).body.data[0].candidateCanReply).toBe(true);
    });
});
