import { describe, expect, it } from "vitest";
import { app, request } from "./helpers";

describe("rate limits", () => {
    it("counts each visitor of the website separately", async () => {
        // 520 requests from the website's server, spread over two visitors.
        for (let i = 0; i < 260; i += 1) {
            const [a, b] = await Promise.all([
                request(app).get("/health").set("x-jobsift-visitor-ip", "203.0.113.10"),
                request(app).get("/health").set("x-jobsift-visitor-ip", "203.0.113.11"),
            ]);
            expect(a.status).toBe(200);
            expect(b.status).toBe(200);
        }
    }, 60000);

    it("still limits a single visitor", async () => {
        let blocked = 0;
        for (let i = 0; i < 505; i += 1) {
            const res = await request(app).get("/health").set("x-jobsift-visitor-ip", "203.0.113.99");
            if (res.status === 429) blocked += 1;
        }
        expect(blocked).toBeGreaterThan(0);
    }, 60000);
});
