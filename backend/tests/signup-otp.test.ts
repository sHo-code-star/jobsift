// Item 19: sign-up and OTP verification.
import { describe, expect, it } from "vitest";
import redis from "../src/libs/redis";
import User from "../src/models/user.model";
import { app, createAccount, request, sentEmails } from "./helpers";

const candidate = {
    role: "candidate",
    name: "Rahim Uddin",
    email: "rahim@example.com",
    password: "Password123!",
};

const storedOtp = (email: string) => redis.get(`otp:${email}`);

describe("Sign-up", () => {
    it("creates an unverified candidate and emails an OTP", async () => {
        const res = await request(app).post("/auth/create-user").send(candidate);

        expect(res.status).toBe(201);
        expect(res.body.data.email).toBe(candidate.email);
        expect(res.body.data.isVerified).toBe(false);
        expect(res.body.data).not.toHaveProperty("password");

        const user = await User.findOne({ email: candidate.email }).select("+password");
        expect(user?.isVerified).toBe(false);
        expect(user?.password).not.toBe(candidate.password); // stored hashed

        const otp = await storedOtp(candidate.email);
        expect(otp).toMatch(/^\d{6}$/);
        const [mail] = sentEmails();
        expect(mail.to).toBe(candidate.email);
        expect(mail.html).toContain(otp);
    });

    it("creates a recruiter linked to their company", async () => {
        const res = await request(app)
            .post("/auth/create-user")
            .send({ ...candidate, role: "recruiter", company: { name: "Sylhet Soft" } });

        expect(res.status).toBe(201);
        const user = await User.findOne({ email: candidate.email }).populate("company");
        expect((user?.company as unknown as { name: string }).name).toBe("Sylhet Soft");
    });

    it("rejects missing fields", async () => {
        const res = await request(app)
            .post("/auth/create-user")
            .send({ ...candidate, password: "" });
        expect(res.status).toBe(400);
        expect(await User.countDocuments()).toBe(0);
    });

    it("does not let anyone sign up as an admin", async () => {
        const res = await request(app)
            .post("/auth/create-user")
            .send({ ...candidate, role: "admin" });
        expect(res.status).toBe(400);
        expect(await User.countDocuments()).toBe(0);
    });

    it("requires a company name for recruiters", async () => {
        const res = await request(app)
            .post("/auth/create-user")
            .send({ ...candidate, role: "recruiter" });
        expect(res.status).toBe(400);
    });

    it("rejects an email that is already registered", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const res = await request(app).post("/auth/create-user").send(candidate);
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("User already exists");
        expect(await User.countDocuments({ email: candidate.email })).toBe(1);
    });
});

describe("OTP verification", () => {
    it("verifies the account with the correct OTP, which then cannot be reused", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const otp = await storedOtp(candidate.email);

        const res = await request(app)
            .post("/auth/verify-user")
            .send({ email: candidate.email, otp });
        expect(res.status).toBe(200);
        expect(res.body.data.isVerified).toBe(true);
        expect((await User.findOne({ email: candidate.email }))?.isVerified).toBe(true);

        const reuse = await request(app)
            .post("/auth/verify-user")
            .send({ email: candidate.email, otp });
        expect(reuse.status).toBe(400);
    });

    it("rejects a wrong OTP and says how many attempts are left", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const otp = await storedOtp(candidate.email);
        const wrong = otp === "111111" ? "222222" : "111111";

        const res = await request(app)
            .post("/auth/verify-user")
            .send({ email: candidate.email, otp: wrong });
        expect(res.status).toBe(400);
        expect(res.body.attemptsLeft).toBe(2);
        expect((await User.findOne({ email: candidate.email }))?.isVerified).toBe(false);
    });

    it("locks verification after three wrong OTPs", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const otp = await storedOtp(candidate.email);
        const wrong = otp === "111111" ? "222222" : "111111";

        const statuses = [];
        for (let i = 0; i < 3; i++) {
            const res = await request(app)
                .post("/auth/verify-user")
                .send({ email: candidate.email, otp: wrong });
            statuses.push(res.status);
        }
        expect(statuses).toEqual([400, 400, 429]);
        expect(await redis.get(`otp_lock:${candidate.email}`)).toBe("true");
    });

    it("rejects an expired OTP", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const otp = await storedOtp(candidate.email);
        await redis.del(`otp:${candidate.email}`); // what expiry does after 5 minutes

        const res = await request(app)
            .post("/auth/verify-user")
            .send({ email: candidate.email, otp });
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("OTP expired or not found");
    });

    it("sends a new OTP on resend", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        await redis.del(`otp_cooldown:${candidate.email}`);

        const res = await request(app).post("/auth/resend-email").send({ email: candidate.email });
        expect(res.status).toBe(200);
        expect(sentEmails()).toHaveLength(2);
    });
});

describe("OTP and reset email limits", () => {
    const resend = () => request(app).post("/auth/resend-email").send({ email: candidate.email });

    it("refuses a resend during the 1-minute cooldown and sends nothing", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        const otp = await storedOtp(candidate.email);

        const res = await resend();
        expect(res.status).toBe(429);
        expect(res.body.message).toBe("Please wait for 1 minute before requesting a new OTP");
        expect(sentEmails()).toHaveLength(1);
        expect(await storedOtp(candidate.email)).toBe(otp); // the first OTP still works
    });

    it("allows 3 resends an hour, then locks for an hour", async () => {
        await request(app).post("/auth/create-user").send(candidate);

        const statuses = [];
        for (let i = 0; i < 4; i++) {
            await redis.del(`otp_cooldown:${candidate.email}`); // as if a minute passed
            statuses.push((await resend()).status);
        }
        expect(statuses).toEqual([200, 200, 200, 429]);
        expect(sentEmails()).toHaveLength(4); // sign-up + 3 resends

        await redis.del(`otp_cooldown:${candidate.email}`);
        const locked = await resend();
        expect(locked.status).toBe(429);
        expect(locked.body.message).toBe("Too many OTP requests. Please try after 1 hour.");
        expect(sentEmails()).toHaveLength(4);
    });

    it("refuses a resend while verification is locked after wrong OTPs", async () => {
        await request(app).post("/auth/create-user").send(candidate);
        await redis.set(`otp_lock:${candidate.email}`, "true");
        await redis.del(`otp_cooldown:${candidate.email}`);

        const res = await resend();
        expect(res.status).toBe(429);
        expect(sentEmails()).toHaveLength(1);
    });

    it("allows 3 password reset emails an hour, then refuses", async () => {
        await createAccount("candidate", { email: "reset@example.com" });

        const statuses = [];
        for (let i = 0; i < 5; i++) {
            const res = await request(app)
                .post("/auth/forgot-password")
                .send({ email: "reset@example.com" });
            statuses.push(res.status);
        }
        expect(statuses).toEqual([200, 200, 200, 429, 429]);
        expect(sentEmails()).toHaveLength(3);
    });
});