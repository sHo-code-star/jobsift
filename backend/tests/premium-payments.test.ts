import { afterEach, describe, expect, it, vi } from "vitest";
import geminiModule from "../src/config/gemini";
import InterViewModel from "../src/models/interview.model";
import Payment from "../src/models/payment.model";
import User from "../src/models/user.model";
import { grantPlan, INTERVIEWS_PER_MONTH } from "../src/services/premium";
import * as sslcommerz from "../src/services/sslcommerz";
import { app, createAccount, createPublishedJob, request, sentEmails, signIn } from "./helpers";

// No real AI or payment gateway: Gemini returns fixed questions, and the
// SSLCommerz calls are fakes the tests control.
vi.mock("../src/config/gemini", () => ({
    default: vi.fn(async () => JSON.stringify(["Tell me about yourself.", "Why this role?", "Describe a hard bug."])),
    getGeminiApiKey: () => "test-gemini-key",
}));

vi.mock("../src/services/sslcommerz", async (importActual) => ({
    ...(await importActual<typeof import("../src/services/sslcommerz")>()),
    startCheckout: vi.fn(async () => "https://sandbox.sslcommerz.com/EasyCheckOut/test-session"),
    validatePayment: vi.fn(),
}));

const gemini = vi.mocked(geminiModule);
const validatePayment = vi.mocked(sslcommerz.validatePayment);

afterEach(() => {
    delete process.env.SSLCZ_STORE_ID;
    delete process.env.SSLCZ_STORE_PASSWORD;
    delete process.env.BACKEND_PUBLIC_URL;
    delete process.env.PAYMENT_MODE;
});

async function candidateWithJob() {
    const recruiter = await createAccount("recruiter");
    const candidate = await createAccount("candidate");
    const job = await createPublishedJob(recruiter);
    const agent = await signIn(candidate.email);
    const startInterview = () => agent.post("/interview/generate").send({ jobId: String(job._id), type: "mixed", amount: 3 });
    return { candidate, agent, startInterview };
}

// The code from the latest JobSift Pay e-mail.
const latestPayCode = () => {
    const mail = sentEmails().filter((m) => /JobSift Pay code/.test(m.subject)).at(-1);
    return mail?.subject.match(/^(\d{6})/)?.[1] ?? "";
};

async function startedCheckout(plan = "interview-pro") {
    const setup = await candidateWithJob();
    const res = await setup.agent.post("/payment/checkout").send({ plan });
    expect(res.status).toBe(201);
    const tranId = res.body.data.tranId as string;
    const order = await setup.agent.get(`/payment/order/${tranId}`);
    const token = String(order.body.data.payUrl).split("/pay/")[1];
    return { ...setup, res, tranId, order: order.body.data, token };
}

describe("premium plans", () => {
    it("lists the three plans with their prices", async () => {
        const res = await request(app).get("/premium/plans");
        expect(res.body.data.plans.map((p: { id: string; price: number }) => [p.id, p.price])).toEqual([
            ["interview-pro", 149],
            ["learning-pro", 99],
            ["jobsift-pro", 199],
        ]);
    });

    it("keeps AI mock interviews locked without a plan", async () => {
        const { startInterview } = await candidateWithJob();
        const res = await startInterview();
        expect(res.status).toBe(402);
        expect(res.body.message).toMatch(/premium/i);
    });

    it("opens mock interviews with Interview Pro and counts them for fair use", async () => {
        const { candidate, agent, startInterview } = await candidateWithJob();
        await grantPlan(candidate._id, "interview-pro");

        const res = await startInterview();

        expect(res.status).toBe(201);
        expect((await InterViewModel.findById(res.body.data._id).lean())?.billing).toBe("pro");
        expect((await agent.get("/premium/me")).body.data.access.interviews).toMatchObject({ active: true, usedThisMonth: 1 });
    });

    it("stops at the monthly fair-use limit", async () => {
        const { candidate, startInterview } = await candidateWithJob();
        await grantPlan(candidate._id, "interview-pro");
        const month = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 7);
        await User.updateOne({ _id: candidate._id }, { $set: { interviewMonth: month, interviewsThisMonth: INTERVIEWS_PER_MONTH } });

        expect((await startInterview()).status).toBe(429);
    });

    it("gives the interview back when the AI fails", async () => {
        const { candidate, agent, startInterview } = await candidateWithJob();
        await grantPlan(candidate._id, "interview-pro");
        gemini.mockRejectedValueOnce(new Error("AI is down"));

        expect((await startInterview()).status).toBeGreaterThanOrEqual(500);
        expect((await agent.get("/premium/me")).body.data.access.interviews.usedThisMonth).toBe(0);
    });

    it("adds 30 days to a pass that is still running", async () => {
        const candidate = await createAccount("candidate");
        await grantPlan(candidate._id, "interview-pro");
        await grantPlan(candidate._id, "interview-pro");
        const until = (await User.findById(candidate._id).lean())?.premium?.interviewsUntil as Date;
        const days = (until.getTime() - Date.now()) / 86400e3;
        expect(days).toBeGreaterThan(59);
        expect(days).toBeLessThan(61);
    });

    it("the bundle opens both features", async () => {
        const candidate = await createAccount("candidate");
        await grantPlan(candidate._id, "jobsift-pro");
        const agent = await signIn(candidate.email);
        const access = (await agent.get("/premium/me")).body.data.access;
        expect(access.interviews.active).toBe(true);
        expect(access.learning.active).toBe(true);
    });

    it("is only for candidates", async () => {
        const recruiter = await createAccount("recruiter");
        const agent = await signIn(recruiter.email);
        expect((await agent.post("/payment/checkout").send({ plan: "jobsift-pro" })).status).toBe(403);
    });
});

describe("JobSift Pay (QR checkout with e-mailed approval code)", () => {
    it("opens a checkout with a QR link, a short code and a 10-minute timer", async () => {
        const { res, order, tranId } = await startedCheckout("jobsift-pro");

        expect(res.body.data.url).toBe(`http://localhost:3000/checkout?tran=${tranId}`);
        expect(order).toMatchObject({ status: "pending", amount: 199, plan: { id: "jobsift-pro" } });
        expect(order.shortCode).toMatch(/^\d{4}-\d{4}$/);
        expect(order.payUrl).toMatch(/^http:\/\/localhost:3000\/pay\/[\w-]{20,}$/);
        const minutes = (new Date(order.expiresAt).getTime() - Date.now()) / 60000;
        expect(minutes).toBeGreaterThan(9);
    });

    it("shows the phone what is being paid for, without the customer's full e-mail", async () => {
        const { token, candidate } = await startedCheckout();
        const res = await request(app).get(`/jobsift-pay/${token}`);
        expect(res.body.data).toMatchObject({ merchant: "JobSift", amount: 149, status: "pending" });
        expect(res.body.data.email).not.toBe(candidate.email);
    });

    it("finds the order from the short code", async () => {
        const { token, order } = await startedCheckout();
        const res = await request(app).post("/jobsift-pay/lookup").send({ code: order.shortCode.replace("-", "") });
        expect(res.body.data.token).toBe(token);
    });

    it("pays only after the e-mailed code is entered, then opens the plan", async () => {
        const { candidate, agent, token, tranId } = await startedCheckout("interview-pro");

        const sent = await request(app).post(`/jobsift-pay/${token}/send-code`).send({});
        expect(sent.status).toBe(200);
        expect(sentEmails().at(-1)?.to).toBe(candidate.email);

        const approved = await request(app).post(`/jobsift-pay/${token}/approve`).send({ code: latestPayCode() });

        expect(approved.status).toBe(200);
        expect(approved.body.data.receipt).toMatchObject({ tranId, plan: "Interview Pro", amount: 149, method: "JobSift Pay (QR)" });
        expect((await agent.get(`/payment/order/${tranId}`)).body.data.status).toBe("paid");
        expect((await agent.get("/premium/me")).body.data.access.interviews.active).toBe(true);
    });

    it("refuses a wrong code and stops the payment after three", async () => {
        const { candidate, token, tranId } = await startedCheckout();
        await request(app).post(`/jobsift-pay/${token}/send-code`).send({});
        const wrong = latestPayCode() === "000000" ? "111111" : "000000";

        const first = await request(app).post(`/jobsift-pay/${token}/approve`).send({ code: wrong });
        await request(app).post(`/jobsift-pay/${token}/approve`).send({ code: wrong });
        const third = await request(app).post(`/jobsift-pay/${token}/approve`).send({ code: wrong });

        expect(first.body.message).toMatch(/2 tries left/);
        expect(third.status).toBe(400);
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("failed");
        expect((await User.findById(candidate._id).lean())?.premium?.interviewsUntil).toBeUndefined();
    });

    it("can't be approved before a code is sent, or after the checkout expires", async () => {
        const { token, tranId } = await startedCheckout();
        expect((await request(app).post(`/jobsift-pay/${token}/approve`).send({ code: "123456" })).status).toBe(400);

        await Payment.updateOne({ tranId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
        expect((await request(app).post(`/jobsift-pay/${token}/send-code`).send({})).status).toBe(409);
        expect((await request(app).get(`/jobsift-pay/${token}`)).body.data.status).toBe("expired");
    });

    it("limits how often a code can be re-sent", async () => {
        const { token } = await startedCheckout();
        await request(app).post(`/jobsift-pay/${token}/send-code`).send({});
        expect((await request(app).post(`/jobsift-pay/${token}/send-code`).send({})).status).toBe(429);
    });

    it("rejects made-up payment links", async () => {
        expect((await request(app).get("/jobsift-pay/not-a-real-token-1234567890")).status).toBe(404);
    });

    it("can be declined on the phone", async () => {
        const { agent, token, tranId } = await startedCheckout();
        await request(app).post(`/jobsift-pay/${token}/cancel`).send({});
        expect((await agent.get(`/payment/order/${tranId}`)).body.data.status).toBe("cancelled");
    });

    it("keeps other people's orders private", async () => {
        const { tranId } = await startedCheckout();
        const other = await createAccount("candidate");
        const otherAgent = await signIn(other.email);
        expect((await otherAgent.get(`/payment/order/${tranId}`)).status).toBe(404);
    });
});

describe("SSLCommerz (when its store details are set)", () => {
    async function startedSslcommerzPurchase() {
        process.env.SSLCZ_STORE_ID = "test-store";
        process.env.SSLCZ_STORE_PASSWORD = "test-store-password";
        process.env.BACKEND_PUBLIC_URL = "https://api.example.com";
        const setup = await candidateWithJob();
        const res = await setup.agent.post("/payment/checkout").send({ plan: "learning-pro" });
        expect(res.status).toBe(201);
        expect(res.body.data.url).toContain("sslcommerz.com");
        return { ...setup, tranId: res.body.data.tranId as string };
    }

    it("opens the plan once SSLCommerz confirms the payment, even if told twice", async () => {
        const { candidate, tranId } = await startedSslcommerzPurchase();
        validatePayment.mockResolvedValue({ valid: true, tranId, amount: 99, currency: "BDT", valId: "v1", cardType: "BKASH-BKash" });

        const back = await request(app)
            .post("/payment/sslcommerz/success")
            .set("Origin", "https://sandbox.sslcommerz.com")
            .type("form")
            .send({ tran_id: tranId, val_id: "v1", status: "VALID" });
        await request(app).post("/payment/sslcommerz/ipn").type("form").send({ tran_id: tranId, val_id: "v1", status: "VALID" });

        expect(back.status).toBe(303);
        expect(back.headers.location).toBe("http://localhost:3000/pricing?payment=success");
        const until = (await User.findById(candidate._id).lean())?.premium?.learningUntil as Date;
        expect((until.getTime() - Date.now()) / 86400e3).toBeLessThan(31);
    });

    it("opens nothing when the payment can't be validated", async () => {
        const { candidate, tranId } = await startedSslcommerzPurchase();
        validatePayment.mockResolvedValue({ valid: false });

        await request(app).post("/payment/sslcommerz/success").type("form").send({ tran_id: tranId, val_id: "fake" });

        expect((await User.findById(candidate._id).lean())?.premium?.learningUntil).toBeUndefined();
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("failed");
    });

    it("can be switched off completely", async () => {
        process.env.PAYMENT_MODE = "off";
        const { agent } = await candidateWithJob();
        expect((await agent.post("/payment/checkout").send({ plan: "learning-pro" })).status).toBe(503);
    });
});
