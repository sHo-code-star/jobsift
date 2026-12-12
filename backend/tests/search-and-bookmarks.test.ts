import { describe, expect, it } from "vitest";
import Skill from "../src/models/skill.model";
import User from "../src/models/user.model";
import { app, createAccount, createPublishedJob, request, signIn } from "./helpers";

const yesterday = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

describe("job search", () => {
    it("hides jobs whose deadline has passed", async () => {
        const recruiter = await createAccount("recruiter");
        await createPublishedJob(recruiter, { title: "Open Role" });
        await createPublishedJob(recruiter, { title: "Closed Role", deadline: yesterday() });

        const res = await request(app).get("/job/get-all-jobs?page=1&limit=10");

        expect(res.status).toBe(200);
        const titles = res.body.data.map((job: { title: string }) => job.title);
        expect(titles).toContain("Open Role");
        expect(titles).not.toContain("Closed Role");
    });

    it("filters by work arrangement", async () => {
        const recruiter = await createAccount("recruiter");
        await createPublishedJob(recruiter, { title: "Remote Role", employmentMode: "Remote" });
        await createPublishedJob(recruiter, { title: "Office Role", employmentMode: "Onsite" });

        const res = await request(app).get("/job/get-all-jobs?page=1&employmentMode=onsite");

        const titles = res.body.data.map((job: { title: string }) => job.title);
        expect(titles).toEqual(["Office Role"]);
    });

    it("treats search text literally instead of as a regular expression", async () => {
        const res = await request(app).get(`/job/get-all-jobs?page=1&title=${encodeURIComponent("(((")}`);
        expect(res.status).toBe(200);
    });

    it("suggests matching titles and locations of open jobs", async () => {
        const recruiter = await createAccount("recruiter");
        await createPublishedJob(recruiter, { title: "Sales Manager", location: "Sylhet" });
        await createPublishedJob(recruiter, { title: "Sales Manager", location: "Dhaka" });
        await createPublishedJob(recruiter, { title: "Salesforce Admin", location: "Sylhet", deadline: yesterday() });

        const titles = await request(app).get("/job/suggestions?field=title&q=sales");
        expect(titles.status).toBe(200);
        expect(titles.body.data).toEqual([{ value: "Sales Manager", count: 2 }]);

        const locations = await request(app).get("/job/suggestions?field=location&q=syl");
        expect(locations.body.data).toEqual([{ value: "Sylhet", count: 1 }]);

        await createPublishedJob(recruiter, { title: "Driver", location: "sylhet" });
        const merged = await request(app).get("/job/suggestions?field=location&q=syl");
        expect(merged.body.data).toEqual([{ value: "Sylhet", count: 2 }]);

        const tooShort = await request(app).get("/job/suggestions?q=s");
        expect(tooShort.body.data).toEqual([]);
    });
});

describe("bookmarks", () => {
    it("saves a job, lists it, and can remove it after the job closes", async () => {
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate");
        const job = await createPublishedJob(recruiter, { title: "Saved Role" });
        const agent = await signIn(candidate.email);

        const saved = await agent.post(`/job/bookmark/${job._id}`);
        expect(saved.status).toBe(200);
        expect(saved.body.data.isBookmarked).toBe(true);

        const list = await agent.get("/job/bookmarks");
        expect(list.body.data.map((item: { title: string }) => item.title)).toEqual(["Saved Role"]);

        job.isActive = false;
        await job.save();

        const removed = await agent.post(`/job/bookmark/${job._id}`);
        expect(removed.status).toBe(200);
        expect(removed.body.data.isBookmarked).toBe(false);
        const user = await User.findById(candidate._id);
        expect(user?.savedJobs).toHaveLength(0);
    });

    it("won't save a job that is no longer available", async () => {
        const recruiter = await createAccount("recruiter");
        const candidate = await createAccount("candidate");
        const job = await createPublishedJob(recruiter, { isActive: false });
        const agent = await signIn(candidate.email);

        const res = await agent.post(`/job/bookmark/${job._id}`);
        expect(res.status).toBe(404);
    });
});

describe("top candidates for a job", () => {
    it("ranks open-to-work candidates for the recruiter who owns the job", async () => {
        const recruiter = await createAccount("recruiter");
        const other = await createAccount("recruiter");
        await createAccount("candidate", { name: "Strong Fit", skills: ["Sales", "Negotiation"], location: "Dhaka", isAvailableForHire: true });
        await createAccount("candidate", { name: "Weak Fit", skills: ["Welding"], location: "Khulna", isAvailableForHire: true });
        await createAccount("candidate", { name: "Not Looking", skills: ["Sales", "Negotiation"], isAvailableForHire: false });
        const skills = await Skill.create([{ name: "Sales" }, { name: "Negotiation" }]);
        const job = await createPublishedJob(recruiter, {
            title: "Sales Executive", location: "Dhaka", description: "Sales and negotiation",
            skillsRequired: skills.map((skill) => skill._id),
        });

        const owner = await signIn(recruiter.email);
        const res = await owner.get(`/job/${job._id}/top-candidates`);
        expect(res.status).toBe(200);
        const names = res.body.data.map((c: { name: string }) => c.name);
        expect(names[0]).toBe("Strong Fit");
        expect(names).not.toContain("Not Looking");
        expect(res.body.data[0]).toHaveProperty("matchFactors");

        const stranger = await signIn(other.email);
        expect((await stranger.get(`/job/${job._id}/top-candidates`)).status).toBe(404);
    });
});
