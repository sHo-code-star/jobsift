import { describe, expect, it, vi } from "vitest";
import geminiModule from "../src/config/gemini";
import { grantPlan } from "../src/services/premium";
import { app, createAccount, request, signIn } from "./helpers";

vi.mock("../src/config/gemini", () => ({
    default: vi.fn(async () => JSON.stringify([
        { question: "What does JSX compile to?", options: ["HTML", "Function calls", "CSS", "JSON"], answer: 1, explanation: "JSX becomes JavaScript function calls." },
        { question: "Which hook stores state?", options: ["useState", "useMemo", "useRef", "useId"], answer: 0, explanation: "useState stores state." },
        { question: "Keys in lists help React…", options: ["style items", "tell items apart", "sort items", "fetch data"], answer: 1, explanation: "Keys identify items." },
    ])),
    getGeminiApiKey: () => "test-gemini-key",
}));

const gemini = vi.mocked(geminiModule);

async function candidate(plan?: "learning-pro" | "interview-pro") {
    const user = await createAccount("candidate");
    if (plan) await grantPlan(user._id, plan);
    return signIn(user.email);
}

describe("premium learning", () => {
    it("shows everyone what the learning paths contain, without the lessons", async () => {
        const res = await request(app).get("/learning/courses");
        expect(res.body.data.length).toBeGreaterThanOrEqual(3);
        expect(res.body.data[0].lessons[0]).not.toHaveProperty("body");
    });

    it("locks the lessons without Learning Pro", async () => {
        const agent = await candidate("interview-pro");
        expect((await agent.get("/learning/courses/frontend-react")).status).toBe(402);
    });

    it("opens the lessons and practice questions with Learning Pro", async () => {
        const agent = await candidate("learning-pro");
        const res = await agent.get("/learning/courses/frontend-react");
        expect(res.status).toBe(200);
        expect(res.body.data.lessons[0].body.length).toBeGreaterThan(200);
        expect(res.body.data.lessons[0].practice.length).toBeGreaterThanOrEqual(3);
    });

    it("makes an AI quiz for any skill, and shares it from the cache", async () => {
        const agent = await candidate("learning-pro");
        gemini.mockClear();

        const first = await agent.post("/learning/practice").send({ skill: "React", kind: "quiz", level: "beginner" });
        const second = await agent.post("/learning/practice").send({ skill: "react", kind: "quiz", level: "beginner" });

        expect(first.status).toBe(200);
        expect(first.body.data.items).toHaveLength(3);
        expect(second.body.data.items).toEqual(first.body.data.items);
        expect(gemini).toHaveBeenCalledTimes(1);
    });

    it("keeps AI practice locked without Learning Pro", async () => {
        const agent = await candidate();
        expect((await agent.post("/learning/practice").send({ skill: "Excel", kind: "flashcards" })).status).toBe(402);
    });
});
