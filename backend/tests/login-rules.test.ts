// Item 19: login rules (Part A item 3 and 4): wrong credentials, unverified,
// blocked and deleted accounts are refused, at login and on protected routes,
// and the password never comes back.
import { describe, expect, it } from "vitest";
import User from "../src/models/user.model";
import { PASSWORD, app, createAccount, request, signIn } from "./helpers";

const login = (email: string, password = PASSWORD) =>
    request(app).post("/auth/login").send({ email, password });

describe("Login rules", () => {
    it("signs in a verified, active account and sets the auth cookies", async () => {
        const user = await createAccount("candidate");

        const res = await login(user.email);
        expect(res.status).toBe(200);
        expect(res.body.data.email).toBe(user.email);
        const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
        expect(cookies.some((c) => c.startsWith("accessToken="))).toBe(true);
        expect(cookies.some((c) => c.startsWith("refreshToken="))).toBe(true);
        expect(cookies.every((c) => /HttpOnly/i.test(c))).toBe(true);
    });

    it("never returns the password, even hashed", async () => {
        const user = await createAccount("candidate");
        const res = await login(user.email);
        expect(res.status).toBe(200);
        expect(res.body.data).not.toHaveProperty("password");
        expect(JSON.stringify(res.body)).not.toContain("$2b$");
    });

    it("rejects a wrong password", async () => {
        const user = await createAccount("candidate");
        const res = await login(user.email, "wrong-password");
        expect(res.status).toBe(401);
        expect(res.body.message).toBe("Invalid credentials");
    });

    it("rejects an unknown email with the same message", async () => {
        const res = await login("nobody@example.com");
        expect(res.status).toBe(401);
        expect(res.body.message).toBe("Invalid credentials");
    });

    it("rejects missing fields", async () => {
        const res = await request(app).post("/auth/login").send({ email: "a@example.com" });
        expect(res.status).toBe(400);
    });

    it("refuses an account whose email is not verified", async () => {
        const user = await createAccount("candidate", { isVerified: false });
        const res = await login(user.email);
        expect(res.status).toBe(403);
        expect(res.body.message).toBe("Verify your email before signing in.");
        expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("refuses a blocked account", async () => {
        const user = await createAccount("recruiter", { isBlocked: true });
        const res = await login(user.email);
        expect(res.status).toBe(403);
        expect(res.body.message).toBe("This account has been blocked.");
        expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("refuses a deleted account", async () => {
        const user = await createAccount("candidate", { isDeleted: true });
        const res = await login(user.email);
        expect(res.status).toBe(403);
        expect(res.body.message).toBe("This account has been deleted.");
    });

    it("protected routes need a login", async () => {
        const res = await request(app).get("/auth/check-auth");
        expect(res.status).toBe(401);
    });

    it("protected routes work for a signed-in user", async () => {
        const user = await createAccount("candidate");
        const agent = await signIn(user.email);
        const res = await agent.get("/auth/check-auth");
        expect(res.status).toBe(200);
        expect(res.body.data.email).toBe(user.email);
        expect(res.body.data).not.toHaveProperty("password");
    });

    it("protected routes refuse a user blocked after signing in", async () => {
        const user = await createAccount("candidate");
        const agent = await signIn(user.email);
        await User.updateOne({ _id: user._id }, { isBlocked: true });

        const res = await agent.get("/auth/check-auth");
        expect(res.status).toBe(403);
        expect(res.body.message).toBe("This account has been blocked.");
    });

    it("protected routes refuse a user deleted after signing in", async () => {
        const user = await createAccount("candidate");
        const agent = await signIn(user.email);
        await User.updateOne({ _id: user._id }, { isDeleted: true });

        const res = await agent.get("/auth/check-auth");
        expect(res.status).toBe(403);
    });
});