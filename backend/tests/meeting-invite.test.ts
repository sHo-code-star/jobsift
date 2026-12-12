import { describe, expect, it } from "vitest";
import Conversation from "../src/models/conversation.model";
import Message from "../src/models/message.model";
import { createAccount, createPublishedJob, signIn } from "./helpers";

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

async function setup() {
    const recruiter = await createAccount("recruiter");
    const candidate = await createAccount("candidate");
    const job = await createPublishedJob(recruiter);
    const conversation = await Conversation.create({
        job: job._id, recruiter: recruiter._id, candidate: candidate._id, applicationId: job._id, startedBy: recruiter._id,
    });
    return { recruiter, candidate, conversation };
}

describe("video interview invitations", () => {
    it("lets the recruiter send a Google Meet invitation into the chat", async () => {
        const { recruiter, conversation } = await setup();
        const agent = await signIn(recruiter.email);

        const res = await agent.post(`/chat/conversations/${conversation._id}/meeting`).send({
            url: "https://meet.google.com/abc-defg-hij", startsAt: tomorrow(), durationMinutes: 45, note: "Portfolio review",
        });

        expect(res.status).toBe(201);
        const message = await Message.findById(res.body.data._id).lean();
        expect(message?.kind).toBe("meeting");
        expect(message?.meeting).toMatchObject({ url: "https://meet.google.com/abc-defg-hij", durationMinutes: 45, note: "Portfolio review" });
    });

    it("does not let candidates send invitations", async () => {
        const { candidate, conversation } = await setup();
        const agent = await signIn(candidate.email);
        const res = await agent.post(`/chat/conversations/${conversation._id}/meeting`).send({
            url: "https://meet.google.com/abc-defg-hij", startsAt: tomorrow(),
        });
        expect(res.status).toBe(403);
    });

    it("rejects unknown links and past times", async () => {
        const { recruiter, conversation } = await setup();
        const agent = await signIn(recruiter.email);

        const badLink = await agent.post(`/chat/conversations/${conversation._id}/meeting`).send({
            url: "https://evil.example.com/meet", startsAt: tomorrow(),
        });
        expect(badLink.status).toBe(400);

        const past = await agent.post(`/chat/conversations/${conversation._id}/meeting`).send({
            url: "https://meet.google.com/abc-defg-hij", startsAt: new Date(Date.now() - 86400000).toISOString(),
        });
        expect(past.status).toBe(400);
    });
});
