import { describe, expect, it } from "vitest";
import { app, request, sentEmails } from "./helpers";

describe("contact form", () => {
    it("emails the team with the sender as reply-to", async () => {
        const res = await request(app).post("/contact").send({ name: "Rina", email: "Rina@Example.com", topic: "Recruiting on JobSift", message: "How do I verify my company?" });
        expect(res.status).toBe(200);
        const mail = sentEmails().find((item) => item.subject.includes("[JobSift contact]")) as { subject: string; html: string; replyTo?: string };
        expect(mail.subject).toBe("[JobSift contact] Recruiting on JobSift from Rina");
        expect(mail.replyTo).toBe("rina@example.com");
        expect(mail.html).toContain("How do I verify my company?");
    });

    it("checks the fields and quietly drops bots", async () => {
        expect((await request(app).post("/contact").send({ name: "A", email: "bad", message: "Hello there friend" })).status).toBe(400);
        expect((await request(app).post("/contact").send({ name: "A", email: "a@b.co", message: "short" })).status).toBe(400);
        const before = sentEmails().length;
        const bot = await request(app).post("/contact").send({ name: "Bot", email: "b@b.co", message: "Buy cheap stuff now!!", website: "spam.example" });
        expect(bot.status).toBe(200);
        expect(sentEmails().length).toBe(before);
    });
});
