import { describe, expect, it } from "vitest";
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
