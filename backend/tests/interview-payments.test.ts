import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InterViewModel from "../src/models/interview.model";
import Payment from "../src/models/payment.model";
import User from "../src/models/user.model";
import geminiModule from "../src/config/gemini";
import * as sslcommerz from "../src/services/sslcommerz";
import { app, createAccount, createPublishedJob, request, signIn } from "./helpers";

// No real AI or payment gateway: Gemini returns fixed questions, and the
// SSLCommerz checkout and validation calls are fakes the tests control.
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

beforeEach(() => {
    process.env.SSLCZ_STORE_ID = "test-store";
    process.env.SSLCZ_STORE_PASSWORD = "test-store-password";
    process.env.BACKEND_PUBLIC_URL = "https://api.example.com";
});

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

// A started purchase, as SSLCommerz will know it.
async function startedPurchase() {
    const setup = await candidateWithJob();
    const res = await setup.agent.post("/payment/interview-pack").send({});
    expect(res.status).toBe(201);
    return { ...setup, tranId: res.body.data.tranId as string };
}

const validFor = (tranId: string, overrides: Record<string, unknown> = {}) => ({
    valid: true, tranId, amount: 149, currency: "BDT", valId: "val-1", cardType: "BKASH-BKash", ...overrides,
});

describe("free mock interviews", () => {
    it("gives two free interviews a month, then asks for a pack", async () => {
        const { agent, startInterview } = await candidateWithJob();

        expect((await startInterview()).status).toBe(201);
        expect((await startInterview()).status).toBe(201);
        const third = await startInterview();

        expect(third.status).toBe(402);
        const quota = await agent.get("/interview/quota");
        expect(quota.body.data).toMatchObject({ freeLimit: 2, freeLeft: 0, credits: 0, pack: { credits: 5, price: 149, currency: "BDT" } });
    });

    it("still counts interviews the candidate deleted", async () => {
        const { agent, startInterview } = await candidateWithJob();
        for (let i = 0; i < 2; i += 1) {
            const res = await startInterview();
            await agent.delete(`/interview/${res.body.data._id}`);
        }
        expect((await startInterview()).status).toBe(402);
    });

    it("gives the interview back when the AI fails", async () => {
        const { agent, startInterview } = await candidateWithJob();
        gemini.mockRejectedValueOnce(new Error("AI is down"));

        expect((await startInterview()).status).toBeGreaterThanOrEqual(500);
        expect((await agent.get("/interview/quota")).body.data.freeLeft).toBe(2);
    });

    it("uses a paid credit once the free ones are gone", async () => {
        const { candidate, agent, startInterview } = await candidateWithJob();
        await User.updateOne({ _id: candidate._id }, { $set: { interviewCredits: 3 } });
        await startInterview();
        await startInterview();

        const paid = await startInterview();

        expect(paid.status).toBe(201);
        expect((await InterViewModel.findById(paid.body.data._id).lean())?.billing).toBe("paid");
        expect((await agent.get("/interview/quota")).body.data.credits).toBe(2);
    });
});

describe("buying an interview pack", () => {
    it("starts a ৳149 SSLCommerz checkout for 5 interviews", async () => {
        const { candidate, agent } = await candidateWithJob();
        const res = await agent.post("/payment/interview-pack").send({});

        expect(res.status).toBe(201);
        expect(res.body.data.url).toContain("sslcommerz.com");
        const payment = await Payment.findOne({ tranId: res.body.data.tranId }).lean();
        expect(payment).toMatchObject({ status: "pending", amount: 149, credits: 5, currency: "BDT" });
        expect(String(payment?.user)).toBe(String(candidate._id));
    });

    it("explains when payments are switched off", async () => {
        delete process.env.SSLCZ_STORE_ID;
        process.env.PAYMENT_MODE = "off";
        const { agent } = await candidateWithJob();
        expect((await agent.post("/payment/interview-pack").send({})).status).toBe(503);
    });

    it("is only for candidates", async () => {
        const recruiter = await createAccount("recruiter");
        const agent = await signIn(recruiter.email);
        expect((await agent.post("/payment/interview-pack").send({})).status).toBe(403);
    });

    it("adds 5 credits once SSLCommerz confirms the payment, even if told twice", async () => {
        const { candidate, tranId } = await startedPurchase();
        validatePayment.mockResolvedValue(validFor(tranId));

        const back = await request(app)
            .post("/payment/sslcommerz/success")
            .set("Origin", "https://sandbox.sslcommerz.com")
            .type("form")
            .send({ tran_id: tranId, val_id: "val-1", status: "VALID" });
        await request(app).post("/payment/sslcommerz/ipn").type("form").send({ tran_id: tranId, val_id: "val-1", status: "VALID" });

        expect(back.status).toBe(303);
        expect(back.headers.location).toBe("http://localhost:3000/mock-interview?payment=success");
        expect((await User.findById(candidate._id).lean())?.interviewCredits).toBe(5);
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("paid");
    });

    it("adds nothing when the payment can't be validated", async () => {
        const { candidate, tranId } = await startedPurchase();
        validatePayment.mockResolvedValue({ valid: false });

        const back = await request(app).post("/payment/sslcommerz/success").type("form").send({ tran_id: tranId, val_id: "made-up" });

        expect(back.headers.location).toBe("http://localhost:3000/mock-interview?payment=failed");
        expect((await User.findById(candidate._id).lean())?.interviewCredits ?? 0).toBe(0);
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("failed");
    });

    it("adds nothing when a smaller amount was paid", async () => {
        const { candidate, tranId } = await startedPurchase();
        validatePayment.mockResolvedValue(validFor(tranId, { amount: 10 }));

        await request(app).post("/payment/sslcommerz/success").type("form").send({ tran_id: tranId, val_id: "val-1" });

        expect((await User.findById(candidate._id).lean())?.interviewCredits ?? 0).toBe(0);
    });

    it("records a cancelled payment and sends the customer back", async () => {
        const { tranId } = await startedPurchase();

        const back = await request(app).post("/payment/sslcommerz/cancel").type("form").send({ tran_id: tranId, status: "CANCELLED" });

        expect(back.headers.location).toBe("http://localhost:3000/mock-interview?payment=cancelled");
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("cancelled");
    });
});

describe("test mode (no payment gateway set up)", () => {
    // Test mode is used whenever the SSLCommerz store details are missing.
    async function startedTestPurchase() {
        delete process.env.SSLCZ_STORE_ID;
        delete process.env.SSLCZ_STORE_PASSWORD;
        const setup = await candidateWithJob();
        const res = await setup.agent.post("/payment/interview-pack").send({});
        expect(res.status).toBe(201);
        return { ...setup, res, tranId: res.body.data.tranId as string };
    }

    it("opens JobSift's own test checkout instead of a gateway", async () => {
        const { res, tranId } = await startedTestPurchase();

        expect(res.body.data.mode).toBe("test");
        expect(res.body.data.url).toBe(`http://localhost:3000/mock-interview/checkout?tran=${tranId}`);
        expect((await Payment.findOne({ tranId }).lean())).toMatchObject({ provider: "test", status: "pending", amount: 149 });
    });

    it("adds 5 interviews once the test payment is confirmed, and only once", async () => {
        const { candidate, agent, tranId } = await startedTestPurchase();

        expect((await agent.get(`/payment/test/${tranId}`)).body.data).toMatchObject({ credits: 5, amount: 149, status: "pending" });
        expect((await agent.post(`/payment/test/${tranId}/pay`).send({})).status).toBe(200);
        expect((await agent.post(`/payment/test/${tranId}/pay`).send({})).status).toBe(200);

        expect((await User.findById(candidate._id).lean())?.interviewCredits).toBe(5);
        expect((await agent.get("/interview/quota")).body.data).toMatchObject({ credits: 5, paymentMode: "test" });
    });

    it("does not let another candidate pay for, or see, someone's checkout", async () => {
        const { candidate, tranId } = await startedTestPurchase();
        const other = await createAccount("candidate");
        const otherAgent = await signIn(other.email);

        expect((await otherAgent.get(`/payment/test/${tranId}`)).status).toBe(404);
        expect((await otherAgent.post(`/payment/test/${tranId}/pay`).send({})).status).toBe(404);
        expect((await User.findById(candidate._id).lean())?.interviewCredits ?? 0).toBe(0);
    });

    it("stops test payments once a real gateway is set up", async () => {
        const { agent, tranId } = await startedTestPurchase();
        process.env.SSLCZ_STORE_ID = "test-store";
        process.env.SSLCZ_STORE_PASSWORD = "test-store-password";

        expect((await agent.post(`/payment/test/${tranId}/pay`).send({})).status).toBe(403);
    });

    it("records a cancelled test checkout", async () => {
        const { agent, tranId } = await startedTestPurchase();

        expect((await agent.post(`/payment/test/${tranId}/cancel`).send({})).status).toBe(200);
        expect((await Payment.findOne({ tranId }).lean())?.status).toBe("cancelled");
        expect((await agent.post(`/payment/test/${tranId}/pay`).send({})).status).toBe(409);
    });
});
