import { describe, expect, it, vi } from "vitest";
import cloudinary from "../src/config/cloudinary";
import User from "../src/models/user.model";
import { app, createAccount, createPublishedJob, jobBody, request, signIn } from "./helpers";

// Pretend uploads to Cloudinary succeed without calling the real service.
cloudinary.config({ cloud_name: "test", api_key: "key", api_secret: "secret" });
vi.spyOn(cloudinary.uploader, "upload_stream").mockImplementation(((
    options: { folder?: string },
    callback: (error: unknown, result: unknown) => void
) => ({
    end: () => callback(undefined, { public_id: `${options.folder}/doc-${Math.random()}`, resource_type: "image", format: "png" }),
})) as never);

const png = Buffer.from("89504e470d0a1a0a", "hex");

describe("legal documents", () => {
    it("stops candidates without documents from applying", async () => {
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate", { identityVerification: undefined, isIdentityVerified: false });
        const job = await createPublishedJob(recruiter);
        const agent = await signIn(candidate.email);

        const res = await agent.post(`/job/apply/${job._id}`).send({ resume: "https://example.com/cv.pdf" });

        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/NID, passport or driving licence/);
    });

    it("stops candidates whose documents aren't approved yet from applying", async () => {
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate", {
            isIdentityVerified: false,
            identityVerification: { status: "pending", documents: [{ kind: "nid", publicId: "test/nid-p", resourceType: "image", format: "jpg" }], submittedAt: new Date() },
        });
        const job = await createPublishedJob(recruiter);
        const agent = await signIn(candidate.email);

        const res = await agent.post(`/job/apply/${job._id}`).send({ resume: "https://example.com/cv.pdf" });
        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/waiting for admin approval/);

        await User.updateOne({ _id: candidate._id }, { "identityVerification.status": "verified", isIdentityVerified: true });
        const approved = await agent.post(`/job/apply/${job._id}`).send({ resume: "https://example.com/cv.pdf" });
        expect(approved.status).toBeLessThan(300);
    });

    it("stops recruiters without documents from submitting jobs, but allows drafts", async () => {
        const recruiter = await createAccount("recruiter", { identityVerification: undefined });
        const agent = await signIn(recruiter.email);

        const submitted = await agent.post("/job/create").send(jobBody(recruiter.company));
        expect(submitted.status).toBe(403);

        const draft = await agent.post("/job/create").send(jobBody(recruiter.company, { isDraft: true }));
        expect(draft.status).toBeLessThan(300);
    });

    it("lets a recruiter post with just an ID; the badge needs an approved trade licence", async () => {
        const recruiter = await createAccount("recruiter", { identityVerification: undefined });
        const admin = await createAccount("admin");
        const agent = await signIn(recruiter.email);
        const adminAgent = await signIn(admin.email);

        // The trade licence is optional.
        const idOnly = await agent.post("/identity")
            .field("identityDocumentType", "nid")
            .attach("identityDocument", png, { filename: "nid.png", contentType: "image/png" });
        expect(idOnly.status).toBe(200);
        expect((await agent.post("/job/create").send(jobBody(recruiter.company))).status).toBe(201);

        expect((await adminAgent.patch(`/admin/users/${recruiter._id}/identity`).send({ status: "verified" })).status).toBe(200);
        let saved = await User.findById(recruiter._id).lean();
        expect(saved?.isIdentityVerified).toBe(true);
        expect(saved?.hasVerifiedBadge).toBe(false);
        const job = await createPublishedJob(recruiter);
        expect((await request(app).get(`/job/get-job/${job._id}`)).body.data.recruiterVerified).toBe(false);

        // Adding the trade licence later sends it for review, then earns the badge.
        const licence = await agent.post("/identity")
            .attach("tradeLicence", png, { filename: "licence.png", contentType: "image/png" });
        expect(licence.status).toBe(200);
        const status = await agent.get("/identity");
        expect(status.body.data).toMatchObject({ status: "pending", hasTradeLicence: true, hasVerifiedBadge: false });
        expect(status.body.data.documents.map((d: { kind: string }) => d.kind)).toEqual(["nid", "trade-licence"]);
        expect((await agent.post("/job/create").send(jobBody(recruiter.company))).status).toBe(201);

        const queue = await adminAgent.get("/admin/identity");
        expect(queue.body.data.map((u: { email: string }) => u.email)).toContain(recruiter.email);
        const links = await adminAgent.get(`/admin/users/${recruiter._id}/identity`);
        expect(links.body.data.documents).toHaveLength(2);
        expect(links.body.data.documents[0].url).toMatch(/^https:\/\//);

        expect((await adminAgent.patch(`/admin/users/${recruiter._id}/identity`).send({ status: "verified" })).status).toBe(200);
        saved = await User.findById(recruiter._id).lean();
        expect(saved?.hasVerifiedBadge).toBe(true);
        expect((await request(app).get(`/job/get-job/${job._id}`)).body.data.recruiterVerified).toBe(true);
    });

    it("gives recruiters who send both documents at once the badge on approval", async () => {
        const recruiter = await createAccount("recruiter", { identityVerification: undefined });
        const admin = await createAccount("admin");
        const agent = await signIn(recruiter.email);
        const uploaded = await agent.post("/identity")
            .field("identityDocumentType", "passport")
            .attach("identityDocument", png, { filename: "passport.png", contentType: "image/png" })
            .attach("tradeLicence", png, { filename: "licence.png", contentType: "image/png" });
        expect(uploaded.status).toBe(200);
        const adminAgent = await signIn(admin.email);
        await adminAgent.patch(`/admin/users/${recruiter._id}/identity`).send({ status: "verified" });
        expect((await User.findById(recruiter._id).lean())?.hasVerifiedBadge).toBe(true);
    });

    it("needs a reason to reject, and lets the person upload again", async () => {
        const candidate = await createAccount("candidate", {
            isIdentityVerified: false,
            identityVerification: { status: "pending", documents: [{ kind: "nid", publicId: "test/nid-r", resourceType: "image", format: "jpg" }], submittedAt: new Date() },
        });
        const admin = await createAccount("admin");
        const adminAgent = await signIn(admin.email);

        const noReason = await adminAgent.patch(`/admin/users/${candidate._id}/identity`).send({ status: "rejected" });
        expect(noReason.status).toBe(400);
        const rejected = await adminAgent.patch(`/admin/users/${candidate._id}/identity`).send({ status: "rejected", reason: "Photo is blurry" });
        expect(rejected.status).toBe(200);

        const agent = await signIn(candidate.email);
        const status = await agent.get("/identity");
        expect(status.body.data).toMatchObject({ status: "rejected", reason: "Photo is blurry" });

        const again = await agent.post("/identity")
            .field("identityDocumentType", "driving-licence")
            .attach("identityDocument", png, { filename: "dl.png", contentType: "image/png" });
        expect(again.status).toBe(200);
    });

    it("accepts documents with the sign-up form and keeps them out of API responses", async () => {
        const res = await request(app).post("/auth/create-user")
            .field("role", "candidate")
            .field("name", "Doc Person")
            .field("email", "doc.person@example.com")
            .field("password", "Password123!")
            .field("identityDocumentType", "nid")
            .attach("identityDocument", png, { filename: "nid.png", contentType: "image/png" });

        expect(res.status).toBe(201);
        expect(res.body.data.identityVerification).toBeUndefined();
        const user = await User.findOne({ email: "doc.person@example.com" }).select("+identityVerification");
        expect(user?.identityVerification?.status).toBe("pending");
    });

    it("rejects files that aren't images or PDFs", async () => {
        const candidate = await createAccount("candidate", { identityVerification: undefined });
        const agent = await signIn(candidate.email);
        const res = await agent.post("/identity")
            .field("identityDocumentType", "nid")
            .attach("identityDocument", Buffer.from("hello"), { filename: "nid.txt", contentType: "text/plain" });
        expect(res.status).toBe(400);
    });
});

describe("badges on existing accounts", () => {
    it("removes the badge from approved recruiters without a trade licence and keeps it for others", async () => {
        const { syncVerifiedBadges } = await import("../src/services/identityDocuments");
        const doc = (kind: string) => ({ kind, publicId: `test/${kind}-${Math.random()}`, resourceType: "image", format: "jpg" });
        const idOnly = await createAccount("recruiter", { isIdentityVerified: true, hasVerifiedBadge: true, identityVerification: { status: "verified", documents: [doc("nid")] } });
        const withLicence = await createAccount("recruiter", { isIdentityVerified: true, identityVerification: { status: "verified", documents: [doc("nid"), doc("trade-licence")] } });
        const candidate = await createAccount("candidate");

        await syncVerifiedBadges();

        expect((await User.findById(idOnly._id).lean())?.hasVerifiedBadge).toBe(false);
        expect((await User.findById(withLicence._id).lean())).toMatchObject({ hasTradeLicence: true, hasVerifiedBadge: true });
        expect((await User.findById(candidate._id).lean())?.hasVerifiedBadge).toBe(true);
    });
});
