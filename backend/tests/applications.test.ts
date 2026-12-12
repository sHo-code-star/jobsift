// Item 19: applying for a job and changing an application's status (Part A
// item 7: the candidate gets an email and an in-app notification).
import { describe, expect, it } from "vitest";
import Job from "../src/models/job.model";
import Notification from "../src/models/notification.model";
import User from "../src/models/user.model";
import { createAccount, createPublishedJob, signIn, sentEmails, waitFor } from "./helpers";

const application = {
    resume: "https://res.cloudinary.com/demo/raw/upload/resume.pdf",
    coverLetter: "I would love to join your team.",
};

async function setup() {
    const recruiter = await createAccount("recruiter");
    const candidate = await createAccount("candidate");
    const job = await createPublishedJob(recruiter);
    return { recruiter, candidate, job, candidateAgent: await signIn(candidate.email) };
}

describe("Applying for a job", () => {
    it("a candidate applies to a published job", async () => {
        const { recruiter, candidate, job, candidateAgent } = await setup();

        const res = await candidateAgent.post(`/job/apply/${job._id}`).send(application);
        expect(res.status).toBe(200);

        const saved = await Job.findById(job._id);
        expect(saved?.applicants).toHaveLength(1);
        const applicant = saved!.applicants[0] as any;
        expect(String(applicant.candidateId)).toBe(String(candidate._id));
        expect(applicant.status).toBe("applied");
        expect(applicant.resume).toBe(application.resume);

        const user = await User.findById(candidate._id);
        expect(user?.appliedJobs?.map((a: any) => String(a.jobId))).toEqual([String(job._id)]);

        const notification = await Notification.findOne({ recipient: recruiter._id });
        expect(notification?.type).toBe("application");
    });

    it("a candidate cannot apply twice", async () => {
        const { job, candidateAgent } = await setup();

        await candidateAgent.post(`/job/apply/${job._id}`).send(application);
        const again = await candidateAgent.post(`/job/apply/${job._id}`).send(application);
        expect(again.status).toBe(400);
        expect(again.body.message).toBe("You have already applied for this job");
        expect((await Job.findById(job._id))?.applicants).toHaveLength(1);
    });

    it("a resume is required", async () => {
        const { job, candidateAgent } = await setup();

        const missing = await candidateAgent.post(`/job/apply/${job._id}`).send({});
        expect(missing.status).toBe(400);
        const insecure = await candidateAgent
            .post(`/job/apply/${job._id}`)
            .send({ resume: "http://example.com/resume.pdf" });
        expect(insecure.status).toBe(400);
        expect((await Job.findById(job._id))?.applicants).toHaveLength(0);
    });

    it("applications close after the deadline", async () => {
        const { recruiter, candidateAgent } = await setup();
        const expired = await createPublishedJob(recruiter, {
            deadline: new Date(Date.now() - 24 * 60 * 60 * 1000),
        });

        const res = await candidateAgent.post(`/job/apply/${expired._id}`).send(application);
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("This job is no longer accepting applications");
    });

    it("jobs that are not approved cannot be applied to", async () => {
        const { recruiter, candidateAgent } = await setup();
        const pending = await createPublishedJob(recruiter, { status: "pending", isPublished: false });

        const res = await candidateAgent.post(`/job/apply/${pending._id}`).send(application);
        expect(res.status).toBe(404);
    });

    it("only candidates can apply", async () => {
        const { recruiter, job } = await setup();
        const agent = await signIn(recruiter.email);

        const res = await agent.post(`/job/apply/${job._id}`).send(application);
        expect(res.status).toBe(403);
    });
});

describe("Changing an application status", () => {
    async function applied() {
        const data = await setup();
        await data.candidateAgent.post(`/job/apply/${data.job._id}`).send(application);
        const job = await Job.findById(data.job._id);
        const applicationId = String((job!.applicants[0] as any)._id);
        const url = `/job/${data.job._id}/applicants/${applicationId}/status`;
        return { ...data, url, recruiterAgent: await signIn(data.recruiter.email) };
    }

    it.each(["shortlisted", "interview", "rejected", "hired"])(
        "moving an application to %s records it, notifies and emails the candidate",
        async (status) => {
            const { candidate, recruiter, job, url, recruiterAgent } = await applied();

            const res = await recruiterAgent.patch(url).send({ status, note: "Thanks for applying" });
            expect(res.status).toBe(200);
            expect(res.body.data.status).toBe(status);
            expect(res.body.data.statusHistory.map((h: any) => h.status)).toEqual(["applied", status]);

            const notification = await waitFor(() =>
                Notification.findOne({ recipient: candidate._id, sender: recruiter._id })
            );
            expect(notification.message).toContain(job.title);
            expect(notification.type).toBe(status === "interview" ? "interview" : "application");

            const mail = await waitFor(() => sentEmails().find((m) => m.to === candidate.email && m.subject === "JobSift application status update"));
            expect(mail.subject).toBe("JobSift application status update");
            expect(mail.html).toContain("Thanks for applying");
        }
    );

    it("refuses a status that is not a valid next stage", async () => {
        const { url, recruiterAgent } = await applied();

        for (const status of ["applied", "approved", undefined]) {
            const res = await recruiterAgent.patch(url).send({ status });
            expect(res.status).toBe(400);
        }
    });

    it("another recruiter cannot change the status", async () => {
        const { url, job } = await applied();
        const other = await signIn((await createAccount("recruiter")).email);

        const res = await other.patch(url).send({ status: "shortlisted" });
        expect(res.status).toBe(403);
        expect(((await Job.findById(job._id))!.applicants[0] as any).status).toBe("applied");
    });

    it("the candidate cannot change their own status", async () => {
        const { url, candidateAgent } = await applied();

        const res = await candidateAgent.patch(url).send({ status: "hired" });
        expect(res.status).toBe(403);
    });
});