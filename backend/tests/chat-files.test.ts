import { describe, expect, it, vi } from "vitest";
import cloudinary from "../src/config/cloudinary";
import Conversation from "../src/models/conversation.model";
import Message from "../src/models/message.model";
import { createAccount, createPublishedJob, signIn } from "./helpers";

// Pretend uploads to Cloudinary succeed without calling the real service.
cloudinary.config({ cloud_name: "test", api_key: "key", api_secret: "secret" });
const upload = vi.spyOn(cloudinary.uploader, "upload_stream").mockImplementation(((
    options: { folder?: string; resource_type?: string },
    callback: (error: unknown, result: unknown) => void
) => ({
    end: () => callback(undefined, { public_id: `${options.folder}/file-${Math.random()}`, resource_type: options.resource_type ?? "raw" }),
})) as never);

async function setup() {
    const recruiter = await createAccount("recruiter");
    const candidate = await createAccount("candidate");
    const job = await createPublishedJob(recruiter);
    const conversation = await Conversation.create({
        job: job._id, recruiter: recruiter._id, candidate: candidate._id, applicationId: job._id, startedBy: recruiter._id,
    });
    return { recruiter, candidate, conversation };
}

const pdf = Buffer.from("%PDF-1.4\n%test\n");

describe("file sharing in chat", () => {
    it("lets the candidate send a CV and the recruiter open it", async () => {
        const { recruiter, candidate, conversation } = await setup();
        const candidateAgent = await signIn(candidate.email);
        // Candidates can reply once the recruiter has written.
        await Conversation.updateOne({ _id: conversation._id }, { candidateCanReply: true });

        const res = await candidateAgent
            .post(`/chat/conversations/${conversation._id}/files`)
            .attach("file", pdf, { filename: "My CV.pdf", contentType: "application/pdf" });

        expect(res.status).toBe(201);
        expect(res.body.data.kind).toBe("file");
        expect(res.body.data.attachment).toMatchObject({ name: "My CV.pdf", mimeType: "application/pdf", resourceType: "raw" });
        const options = upload.mock.calls.at(-1)?.[0] as { type?: string };
        expect(options.type).toBe("private");
        const saved = await Conversation.findById(conversation._id).lean();
        expect(saved?.lastMessage).toBe("📎 My CV.pdf");

        const recruiterAgent = await signIn(recruiter.email);
        const link = await recruiterAgent.get(`/chat/messages/${res.body.data._id}/file?format=json`);
        expect(link.status).toBe(200);
        expect(link.body.data.url).toContain("api.cloudinary.com");
        const redirect = await recruiterAgent.get(`/chat/messages/${res.body.data._id}/file`);
        expect(redirect.status).toBe(302);
    });

    it("keeps files away from people outside the conversation", async () => {
        const { recruiter, conversation } = await setup();
        const recruiterAgent = await signIn(recruiter.email);
        const res = await recruiterAgent
            .post(`/chat/conversations/${conversation._id}/files`)
            .attach("file", pdf, { filename: "offer.pdf", contentType: "application/pdf" });
        expect(res.status).toBe(201);

        const stranger = await createAccount("candidate");
        const strangerAgent = await signIn(stranger.email);
        expect((await strangerAgent.get(`/chat/messages/${res.body.data._id}/file`)).status).toBe(403);
        expect((await strangerAgent
            .post(`/chat/conversations/${conversation._id}/files`)
            .attach("file", pdf, { filename: "x.pdf", contentType: "application/pdf" })).status).toBe(403);
    });

    it("refuses unsupported files and closed conversations", async () => {
        const { candidate, conversation } = await setup();
        const agent = await signIn(candidate.email);
        const exe = await agent
            .post(`/chat/conversations/${conversation._id}/files`)
            .attach("file", Buffer.from("MZ"), { filename: "setup.exe", contentType: "application/x-msdownload" });
        expect(exe.status).toBe(400);

        await Conversation.updateOne({ _id: conversation._id }, { status: "closed" });
        const closed = await agent
            .post(`/chat/conversations/${conversation._id}/files`)
            .attach("file", pdf, { filename: "cv.pdf", contentType: "application/pdf" });
        expect(closed.status).toBe(400);
        expect(await Message.countDocuments({ conversation: conversation._id })).toBe(0);
    });
});
