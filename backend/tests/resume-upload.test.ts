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

    it("keeps uploading PDFs the same way", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);
        const res = await agent.post("/upload-resume")
            .attach("resume", Buffer.from("%PDF-1.4"), { filename: "cv.pdf", contentType: "application/pdf" });

        expect(res.status).toBe(200);
        const options = upload.mock.calls.at(-1)?.[1] as { resource_type?: string };
        expect(options.resource_type).toBeUndefined();
    });
});
