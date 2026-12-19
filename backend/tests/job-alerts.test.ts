import { describe, expect, it } from "vitest";
import JobAlert from "../src/models/jobAlert.model";
import Notification from "../src/models/notification.model";
import User from "../src/models/user.model";
import { sendJobAlertDigests, unsubscribeToken } from "../src/services/jobAlerts";
import { app, createAccount, createPublishedJob, request, sentEmails, signIn, waitFor } from "./helpers";

// One candidate who fits a remote, full-time job in Dhaka, and one who doesn't.
async function setup() {
    const recruiter = await createAccount("recruiter");
    const admin = await createAccount("admin");
    const fits = await createAccount("candidate", {
        location: "Dhaka",
        jobPreferences: { jobType: "full-time", workMode: "Remote", preferredLocation: "Dhaka" },
    });
    const doesNotFit = await createAccount("candidate", {
        location: "Chittagong",
        jobPreferences: { jobType: "part-time", workMode: "Onsite", preferredLocation: "Chittagong" },
    });
    const job = await createPublishedJob(recruiter, { title: "Remote React Developer", status: "pending", isPublished: false });
    return { admin, fits, doesNotFit, job };
}

async function approve(adminEmail: string, jobId: unknown) {
    const agent = await signIn(adminEmail);
    const res = await agent.patch(`/admin/jobs/${jobId}`).send({ status: "published" });
    expect(res.status).toBe(200);
}

describe("job alerts", () => {
    it("tells matching candidates in the app as soon as a job is approved", async () => {
        const { admin, fits, doesNotFit, job } = await setup();
        await approve(admin.email, job._id);

        const note = await waitFor(() => Notification.findOne({ recipient: fits._id, link: `/job/${job._id}` }).lean());
        expect(note.message).toMatch(/Remote React Developer/);
        expect(await Notification.findOne({ recipient: doesNotFit._id, link: `/job/${job._id}` })).toBeNull();
    });

    it("sends one daily digest e-mail per candidate, only once", async () => {
        const { admin, fits, job } = await setup();
        await approve(admin.email, job._id);
        await waitFor(() => JobAlert.findOne({ user: fits._id }));

        const first = await sendJobAlertDigests();
        const second = await sendJobAlertDigests();

        expect(first.sent).toBe(1);
        expect(second.sent).toBe(0);
        const digest = sentEmails().find((mail) => mail.to === fits.email && /new job/.test(mail.subject));
        expect(digest?.html).toContain("Remote React Developer");
        expect(digest?.html).toContain("Unsubscribe");
    });

    it("leaves people out of the e-mail when they turned it off", async () => {
        const { admin, fits, job } = await setup();
        const agent = await signIn(fits.email);
        await agent.patch("/notification/job-alerts").send({ emails: false });
        await approve(admin.email, job._id);
        await waitFor(() => JobAlert.findOne({ user: fits._id }));

        expect((await sendJobAlertDigests()).sent).toBe(0);
        expect((await agent.get("/notification/job-alerts")).body.data.emails).toBe(false);
    });

    it("lets people unsubscribe from the link in the e-mail", async () => {
        const candidate = await createAccount("candidate");
        const res = await request(app).post("/notification/job-alerts/unsubscribe").send({ token: unsubscribeToken(candidate._id) });
        expect(res.status).toBe(200);
        expect((await User.findById(candidate._id).lean())?.jobAlertEmails).toBe(false);
        expect((await request(app).post("/notification/job-alerts/unsubscribe").send({ token: "forged" })).status).toBe(400);
    });
});
