import { describe, expect, it } from "vitest";
import JobCategory from "../src/models/jobCategory.model";
import Skill from "../src/models/skill.model";
import { ensureDefaultTaxonomy } from "../src/services/jobTaxonomy";
import { createAccount, jobBody, signIn } from "./helpers";

describe("skills and categories for every kind of job", () => {
    it("adds non-tech defaults once, without duplicating existing ones", async () => {
        await JobCategory.create({ name: "finance" });
        const first = await ensureDefaultTaxonomy();
        expect(first.categories).toBeGreaterThan(40);
        expect(first.skills).toBeGreaterThan(100);
        expect(await JobCategory.exists({ name: "Textile & Garments (RMG)" })).toBeTruthy();
        expect(await Skill.exists({ name: "Tally" })).toBeTruthy();
        expect(await Skill.exists({ name: "Patient care" })).toBeTruthy();

        const again = await ensureDefaultTaxonomy();
        expect(again).toEqual({ skills: 0, categories: 0 });
    });

    it("lets a recruiter type a new skill or category when posting", async () => {
        const recruiter = await createAccount("recruiter");
        const agent = await signIn(recruiter.email);
        const existing = await Skill.create({ name: "Microsoft Excel" });

        const res = await agent.post("/job/create").send(jobBody(recruiter.company, {
            title: "Garments Merchandiser",
            skillsRequired: [String(existing._id), "microsoft excel", "Buyer communication"],
            jobCategory: ["Textile & Garments (RMG)"],
        }));
        expect(res.status).toBe(201);
        expect(res.body.data.skillsRequired).toHaveLength(2);
        expect(await Skill.countDocuments({ name: /^microsoft excel$/i })).toBe(1);
        expect(await Skill.exists({ name: "Buyer communication" })).toBeTruthy();
        expect(await JobCategory.exists({ name: "Textile & Garments (RMG)" })).toBeTruthy();
    });
});
