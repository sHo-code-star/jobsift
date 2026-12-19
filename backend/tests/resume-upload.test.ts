import { describe, expect, it, vi } from "vitest";
import cloudinary from "../src/config/cloudinary";
import { createAccount, signIn } from "./helpers";

cloudinary.config({ cloud_name: "test", api_key: "key", api_secret: "secret" });
const upload = vi.spyOn(cloudinary.uploader, "upload").mockImplementation((async (_path: string, options: { public_id?: string; resource_type?: string }) => ({
    secure_url: `https://res.cloudinary.com/test/${options.resource_type ?? "image"}/upload/${options.public_id ?? "resumes/cv"}`,
    public_id: options.public_id ?? "resumes/cv",
})) as never);

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("uploading a resume to apply", () => {
    it("stores Word files as documents so Cloudinary accepts them", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);
        // A .docx starts with the ZIP signature "PK".
        const res = await agent.post("/upload-resume")
            .attach("resume", Buffer.from("PK\u0003\u0004word"), { filename: "Tahmid CV.docx", contentType: DOCX });

        expect(res.status).toBe(200);
        const options = upload.mock.calls.at(-1)?.[1] as { resource_type?: string; public_id?: string };
        expect(options.resource_type).toBe("raw");
        expect(options.public_id).toMatch(/^Tahmid_CV-\d+\.docx$/);
        expect(res.body.data.resumeUrl).toContain("/raw/upload/");
    });

    it("stores PDFs as documents too, so they can be opened", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);
        const res = await agent.post("/upload-resume")
            .attach("resume", Buffer.from("%PDF-1.4"), { filename: "cv.pdf", contentType: "application/pdf" });

        expect(res.status).toBe(200);
        const options = upload.mock.calls.at(-1)?.[1] as { resource_type?: string; public_id?: string };
        expect(options.resource_type).toBe("raw");
        expect(options.public_id).toMatch(/^cv-\d+\.pdf$/);
    });
});

describe("opening an applicant's resume", () => {
    it("gives the recruiter a signed link, including for PDFs stored the old way", async () => {
        const { createPublishedJob } = await import("./helpers");
        const Job = (await import("../src/models/job.model")).default;
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate");
        const job = await createPublishedJob(recruiter);
        const candidateAgent = await signIn(candidate.email);
        const oldStyle = "https://res.cloudinary.com/test/image/upload/v1797107212/resumes/jbcfgjjw6tow5fl5qwmg.pdf";
        expect((await candidateAgent.post(`/job/apply/${job._id}`).send({ resume: oldStyle })).status).toBeLessThan(300);
        const applicationId = String(((await Job.findById(job._id).lean())?.applicants?.[0] as { _id?: unknown } | undefined)?._id);

        const recruiterAgent = await signIn(recruiter.email);
        const res = await recruiterAgent.get(`/job/${job._id}/applicants/${applicationId}/resume`);
        expect(res.status).toBe(302);
        const link = new URL(res.headers.location);
        expect(link.hostname).toBe("api.cloudinary.com");
        expect(link.pathname).toBe("/v1_1/test/image/download");
        expect(link.searchParams.get("public_id")).toBe("resumes/jbcfgjjw6tow5fl5qwmg");
        expect(link.searchParams.get("format")).toBe("pdf");
        expect(link.searchParams.get("type")).toBe("upload");

        const stranger = await createAccount("recruiter");
        const strangerAgent = await signIn(stranger.email);
        expect((await strangerAgent.get(`/job/${job._id}/applicants/${applicationId}/resume`)).status).toBe(403);
    });
});
