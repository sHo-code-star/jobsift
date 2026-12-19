import { describe, expect, it } from "vitest";
import Company from "../src/models/company.model";
import { toWebUrl } from "../src/utils/webUrl";
import { createAccount, signIn } from "./helpers";

describe("links typed without https://", () => {
    it("normalises everyday link formats", () => {
        expect(toWebUrl("www.linkedin.com/company/revex-studio")).toBe("https://www.linkedin.com/company/revex-studio");
        expect(toWebUrl("revexstudio.tech")).toBe("https://revexstudio.tech/");
        expect(toWebUrl("site.com.bd/about")).toBe("https://site.com.bd/about");
        expect(toWebUrl("http://example.org")).toBe("http://example.org/");
        expect(toWebUrl("not a link")).toBeNull();
        expect(toWebUrl("javascript:alert(1)")).toBeNull();
        expect(toWebUrl("")).toBeNull();
    });

    it("saves a company profile with plain website and social links", async () => {
        const recruiter = await createAccount("recruiter");
        const agent = await signIn(recruiter.email);
        const res = await agent.patch("/company/update-company").send({
            name: "RevEX Studio",
            website: "revexstudio.tech",
            socialLinks: [{ platform: "LinkedIn", url: "www.linkedin.com/company/revex-studio" }],
        });
        expect(res.status).toBe(200);
        const company = await Company.findById(recruiter.company).lean();
        expect(company?.website).toBe("https://revexstudio.tech/");
        expect((company?.socialLinks?.[0] as { url?: string } | undefined)?.url).toBe("https://www.linkedin.com/company/revex-studio");
    });

    it("rejects text that isn't a link", async () => {
        const recruiter = await createAccount("recruiter");
        const agent = await signIn(recruiter.email);
        const res = await agent.patch("/company/update-company").send({
            name: "RevEX Studio",
            socialLinks: [{ platform: "LinkedIn", url: "my linkedin" }],
        });
        expect(res.status).toBe(400);
    });

    it("saves personal social links typed without https://", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);
        const res = await agent.patch("/auth/update-social-links").send({
            socialLinks: [{ platform: "GitHub", url: "github.com/sahil" }],
        });
        expect(res.status).toBe(200);
        expect(res.body.data?.socialLinks?.[0]?.url ?? res.body.user?.socialLinks?.[0]?.url).toBe("https://github.com/sahil");
    });
});
