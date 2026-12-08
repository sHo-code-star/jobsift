// Item 19: posting a job and approving it (Part A item 2: Draft, Pending,
// Published after admin approval, or Rejected with a reason).
import { describe, expect, it } from "vitest";
import Job from "../src/models/job.model";
import Notification from "../src/models/notification.model";
import { app, createAccount, inDays, jobBody, request, signIn } from "./helpers";

async function recruiterAgent() {
    const recruiter = await createAccount("recruiter");
    return { recruiter, agent: await signIn(recruiter.email) };
}

const isPublic = async (jobId: string) => {
    const [detail, list] = await Promise.all([
        request(app).get(`/job/get-job/${jobId}`),
        request(app).get("/job/get-all-jobs"),
    ]);
    const listed = (list.body.data as { _id: string }[]).some((job) => job._id === jobId);
    return { detail: detail.status, listed };
};

describe("Posting a job", () => {
    it("a recruiter's submitted job waits for review and is hidden from candidates", async () => {
        const { recruiter, agent } = await recruiterAgent();

        const res = await agent.post("/job/create").send(jobBody(recruiter.company));
        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Job submitted for review");
        expect(res.body.data.status).toBe("pending");
        expect(res.body.data.isPublished).toBe(false);
        expect(res.body.data.salaryRange.currency).toBe("BDT");

        expect(await isPublic(res.body.data._id)).toEqual({ detail: 404, listed: false });
    });

    it("tells admins a new job is waiting for review", async () => {
        const admin = await createAccount("admin");
        const { recruiter, agent } = await recruiterAgent();

        await agent.post("/job/create").send(jobBody(recruiter.company));
        const notification = await Notification.findOne({ recipient: admin._id });
        expect(notification?.type).toBe("job");
        expect(notification?.message).toContain("waiting for review");
    });

    it("saves a draft without the full details", async () => {
        const { agent } = await recruiterAgent();

        const res = await agent.post("/job/create").send({ title: "Draft role" });
        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Draft saved");
        expect(res.body.data.status).toBe("draft");
        expect(await isPublic(res.body.data._id)).toEqual({ detail: 404, listed: false });
    });

    it("refuses to submit a job with missing details", async () => {
        const { recruiter, agent } = await recruiterAgent();

        const res = await agent
            .post("/job/create")
            .send(jobBody(recruiter.company, { skillsRequired: [], deadline: undefined }));
        expect(res.status).toBe(400);
        expect(await Job.countDocuments()).toBe(0);
    });

    it("refuses a deadline in the past", async () => {
        const { recruiter, agent } = await recruiterAgent();

        const res = await agent
            .post("/job/create")
            .send(jobBody(recruiter.company, { deadline: inDays(-2) }));
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Application deadline must be today or later");
    });

    it("refuses a job for another recruiter's company", async () => {
        const other = await createAccount("recruiter");
        const { agent } = await recruiterAgent();

        const res = await agent.post("/job/create").send(jobBody(other.company));
        expect(res.status).toBe(403);
    });

    it("only recruiters can post jobs", async () => {
        const candidate = await createAccount("candidate");
        const agent = await signIn(candidate.email);

        const res = await agent.post("/job/create").send(jobBody(undefined));
        expect(res.status).toBe(403);
    });

    it("requires a login to post", async () => {
        const res = await request(app).post("/job/create").send(jobBody(undefined));
        expect(res.status).toBe(401);
    });
});

describe("Approving a job", () => {
    async function pendingJob() {
        const { recruiter, agent } = await recruiterAgent();
        const res = await agent.post("/job/create").send(jobBody(recruiter.company));
        return { recruiter, jobId: res.body.data._id as string };
    }

    it("an admin approves a pending job and it goes live", async () => {
        const { recruiter, jobId } = await pendingJob();
        const admin = await signIn((await createAccount("admin")).email);

        const res = await admin.patch(`/admin/jobs/${jobId}`).send({ status: "published" });
        expect(res.status).toBe(200);

        const job = await Job.findById(jobId);
        expect(job?.status).toBe("published");
        expect(job?.isPublished).toBe(true);
        expect(await isPublic(jobId)).toEqual({ detail: 200, listed: true });

        const notification = await Notification.findOne({ recipient: recruiter._id });
        expect(notification?.message).toContain("approved");
    });

    it("an admin rejects a job with a reason, and it stays hidden", async () => {
        const { recruiter, jobId } = await pendingJob();
        const admin = await signIn((await createAccount("admin")).email);

        const res = await admin
            .patch(`/admin/jobs/${jobId}`)
            .send({ status: "rejected", reason: "Salary range is missing details" });
        expect(res.status).toBe(200);

        const job = await Job.findById(jobId);
        expect(job?.status).toBe("rejected");
        expect(job?.rejectionReason).toBe("Salary range is missing details");
        expect(await isPublic(jobId)).toEqual({ detail: 404, listed: false });

        const notification = await Notification.findOne({ recipient: recruiter._id });
        expect(notification?.message).toContain("Salary range is missing details");
    });

    it("rejecting needs a reason", async () => {
        const { jobId } = await pendingJob();
        const admin = await signIn((await createAccount("admin")).email);

        const res = await admin.patch(`/admin/jobs/${jobId}`).send({ status: "rejected" });
        expect(res.status).toBe(400);
        expect((await Job.findById(jobId))?.status).toBe("pending");
    });

    it("a job that is already reviewed cannot be reviewed again", async () => {
        const { jobId } = await pendingJob();
        const admin = await signIn((await createAccount("admin")).email);

        await admin.patch(`/admin/jobs/${jobId}`).send({ status: "published" });
        const again = await admin
            .patch(`/admin/jobs/${jobId}`)
            .send({ status: "rejected", reason: "Too late" });
        expect(again.status).toBe(409);
        expect((await Job.findById(jobId))?.status).toBe("published");
    });

    it("recruiters and candidates cannot approve jobs", async () => {
        const { recruiter, jobId } = await pendingJob();
        const candidate = await createAccount("candidate");

        for (const email of [recruiter.email, candidate.email]) {
            const agent = await signIn(email);
            const res = await agent.patch(`/admin/jobs/${jobId}`).send({ status: "published" });
            expect(res.status).toBe(403);
        }
        expect((await Job.findById(jobId))?.status).toBe("pending");
    });
});