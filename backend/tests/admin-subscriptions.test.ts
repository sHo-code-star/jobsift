import { describe, expect, it } from "vitest";
import Notification from "../src/models/notification.model";
import Payment from "../src/models/payment.model";
import SubscriptionEvent from "../src/models/subscriptionEvent.model";
import User from "../src/models/user.model";
import { grantPlan } from "../src/services/premium";
import { runSubscriptionCheck } from "../src/services/subscriptions";
import { createAccount, sentEmails, signIn } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

async function adminAgent() {
    const admin = await createAccount("admin");
    return signIn(admin.email);
}

async function subscriber(plan: "interview-pro" | "learning-pro" | "jobsift-pro" = "jobsift-pro") {
    const candidate = await createAccount("candidate");
    await grantPlan(candidate._id, plan);
    return candidate;
}

const until = async (id: unknown, feature: "interviews" | "learning") =>
    (await User.findById(id).lean())?.premium?.[`${feature}Until`] as Date | undefined;

describe("admin: subscriptions", () => {
    it("is for admins only", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);
        expect((await agent.get("/admin/subscriptions/summary")).status).toBe(403);
    });

    it("shows the numbers and lists active, ending-soon and expired subscribers", async () => {
        const active = await subscriber();
        const ending = await subscriber("interview-pro");
        await User.updateOne({ _id: ending._id }, { $set: { "premium.interviewsUntil": new Date(Date.now() + 2 * DAY) } });
        const expired = await subscriber("learning-pro");
        await User.updateOne({ _id: expired._id }, { $set: { "premium.learningUntil": new Date(Date.now() - DAY) } });
        await Payment.create({ user: active._id, product: "jobsift-pro", amount: 199, status: "paid", paidAt: new Date(), tranId: "JS-TEST-1" });
        const agent = await adminAgent();

        const summary = (await agent.get("/admin/subscriptions/summary")).body.data;
        expect(summary).toMatchObject({ active: 2, interviews: 2, learning: 1, expiring: 1, expired: 1 });
        expect(summary.revenue).toMatchObject({ total: 199, thisMonth: 199, payments: 1 });

        const list = async (status: string) =>
            (await agent.get(`/admin/subscriptions?status=${status}`)).body.data.map((row: { email: string }) => row.email).sort();
        expect(await list("active")).toEqual([active.email, ending.email].sort());
        expect(await list("expiring")).toEqual([ending.email]);
        expect(await list("expired")).toEqual([expired.email]);
        expect((await agent.get(`/admin/subscriptions?status=all&search=${encodeURIComponent(active.email)}`)).body.data[0])
            .toMatchObject({ status: "active", totalSpent: 199 });
        expect((await agent.get("/admin/subscriptions/payments?status=paid")).body.data[0]).toMatchObject({ tranId: "JS-TEST-1", planName: "JobSift Pro" });
    });

    it("cancels a pass now, tells the candidate why, and logs it", async () => {
        const candidate = await subscriber();
        const agent = await adminAgent();

        expect((await agent.post(`/admin/subscriptions/${candidate._id}/cancel`).send({ feature: "interviews" })).status).toBe(400);
        const res = await agent.post(`/admin/subscriptions/${candidate._id}/cancel`).send({ feature: "interviews", reason: "Refund requested" });

        expect(res.status).toBe(200);
        expect((await until(candidate._id, "interviews"))!.getTime()).toBeLessThanOrEqual(Date.now());
        expect((await until(candidate._id, "learning"))!.getTime()).toBeGreaterThan(Date.now());
        const access = (await (await signIn(candidate.email)).get("/premium/me")).body.data.access;
        expect(access.interviews.active).toBe(false);
        expect(access.learning.active).toBe(true);
        expect((await Notification.findOne({ recipient: candidate._id }).sort({ createdAt: -1 }).lean())?.message).toMatch(/Refund requested/);
        expect(sentEmails().some((mail) => mail.to === candidate.email && /cancelled/.test(mail.subject))).toBe(true);

        const detail = (await agent.get(`/admin/subscriptions/${candidate._id}`)).body.data;
        expect(detail.events[0]).toMatchObject({ action: "cancelled", features: ["interviews"], reason: "Refund requested" });
        expect(detail.events[0].by.email).toBeTruthy();
        expect((await agent.post(`/admin/subscriptions/${candidate._id}/cancel`).send({ feature: "interviews", reason: "Again" })).status).toBe(409);
    });

    it("extends a pass, and re-opens an expired one", async () => {
        const candidate = await subscriber("interview-pro");
        await User.updateOne({ _id: candidate._id }, { $set: { "premium.interviewsUntil": new Date(Date.now() - DAY) } });
        const agent = await adminAgent();

        expect((await agent.post(`/admin/subscriptions/${candidate._id}/extend`).send({ feature: "interviews", days: 120, reason: "Gift" })).status).toBe(400);
        const res = await agent.post(`/admin/subscriptions/${candidate._id}/extend`).send({ feature: "interviews", days: 7, reason: "Sorry for the outage" });

        expect(res.status).toBe(200);
        const days = ((await until(candidate._id, "interviews"))!.getTime() - Date.now()) / DAY;
        expect(days).toBeGreaterThan(6.9);
        expect(days).toBeLessThan(7.1);
        expect(await SubscriptionEvent.countDocuments({ user: candidate._id, action: "extended", days: 7 })).toBe(1);
    });
});

describe("automatic plan endings", () => {
    it("reminds 3 days before the end, once", async () => {
        const candidate = await subscriber("interview-pro");
        await User.updateOne({ _id: candidate._id }, { $set: { "premium.interviewsUntil": new Date(Date.now() + 2 * DAY) } });

        expect((await runSubscriptionCheck(undefined)).reminders).toBe(1);
        expect((await runSubscriptionCheck(undefined)).reminders).toBe(0);
        expect(sentEmails().filter((mail) => mail.to === candidate.email && /ends on/.test(mail.subject))).toHaveLength(1);
        expect(await SubscriptionEvent.countDocuments({ user: candidate._id, action: "ending-soon" })).toBe(1);
    });

    it("closes the features when the 30 days are up and says so once", async () => {
        const candidate = await subscriber("jobsift-pro");
        const past = new Date(Date.now() - 60 * 1000);
        await User.updateOne({ _id: candidate._id }, { $set: { "premium.interviewsUntil": past, "premium.learningUntil": past } });

        expect((await runSubscriptionCheck(undefined)).endings).toBe(1);
        expect((await runSubscriptionCheck(undefined)).endings).toBe(0);
        const ended = sentEmails().filter((mail) => mail.to === candidate.email && /has ended/.test(mail.subject));
        expect(ended).toHaveLength(1);
        expect(ended[0].subject).toMatch(/Interview Pro and Learning Pro/);
        const access = (await (await signIn(candidate.email)).get("/premium/me")).body.data.access;
        expect(access.interviews.active).toBe(false);
        expect(access.learning.active).toBe(false);
    });

    it("reminds again for a renewed pass, and doesn't send 'ended' after an admin cancel", async () => {
        const candidate = await subscriber("interview-pro");
        await User.updateOne({ _id: candidate._id }, { $set: { "premium.interviewsUntil": new Date(Date.now() + DAY) } });
        await runSubscriptionCheck(undefined);
        await grantPlan(candidate._id, "interview-pro"); // Renewed: now ends in 31 days.
        await User.updateOne({ _id: candidate._id }, { $set: { "premium.interviewsUntil": new Date(Date.now() + 2 * DAY) } });
        expect((await runSubscriptionCheck(undefined)).reminders).toBe(1);

        const agent = await adminAgent();
        await agent.post(`/admin/subscriptions/${candidate._id}/cancel`).send({ feature: "all", reason: "Duplicate account" });
        expect((await runSubscriptionCheck(undefined)).endings).toBe(0);
    });
});

describe("admin: payments log", () => {
    it("shows unapproved checkouts as timed out once their 10 minutes are up", async () => {
        const candidate = await createAccount("candidate");
        await Payment.create({ user: candidate._id, product: "jobsift-pro", amount: 199, status: "pending", tranId: "JS-OLD", expiresAt: new Date(Date.now() - 60 * 1000) });
        await Payment.create({ user: candidate._id, product: "interview-pack", amount: 149, status: "paid", paidAt: new Date(), tranId: "JS-PACK" });
        const agent = await adminAgent();

        const rows = (await agent.get("/admin/subscriptions/payments")).body.data;
        expect(rows.find((row: { tranId: string }) => row.tranId === "JS-OLD")).toMatchObject({ status: "expired" });
        expect(rows.find((row: { tranId: string }) => row.tranId === "JS-PACK")).toMatchObject({ planName: "Interview pack (old)" });
        expect((await agent.get("/admin/subscriptions/summary")).body.data.pendingCheckouts).toBe(0);
    });
});
