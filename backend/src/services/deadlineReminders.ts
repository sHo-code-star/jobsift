import Job from "../models/job.model";
import User from "../models/user.model";
import { publishedJobFilter } from "../utils/jobVisibility";
import { sendDeadlineReminderEmail } from "./accountEmails";

/** How far ahead of the deadline the reminder goes out. */
export const REMINDER_WINDOW_HOURS = 48;

/**
 * E-mails candidates who saved a job whose deadline is within the next
 * REMINDER_WINDOW_HOURS and who have not applied yet. Each candidate gets
 * at most one reminder per job.
 */
export async function sendDeadlineReminders(now = new Date()) {
    const until = new Date(now.getTime() + REMINDER_WINDOW_HOURS * 60 * 60 * 1000);
    const jobs = await Job.find({
        ...publishedJobFilter,
        deadline: { $gt: now, $lte: until },
        "bookmarkedBy.0": { $exists: true },
    })
        .select("+deadlineRemindersSent title deadline company bookmarkedBy applicants.candidateId")
        .populate("company", "name")
        .lean();

    let sent = 0;
    for (const job of jobs) {
        const already = new Set((job.deadlineRemindersSent ?? []).map(String));
        const applied = new Set(((job.applicants ?? []) as Array<{ candidateId?: unknown }>).map((a) => String(a.candidateId)));
        const due = (job.bookmarkedBy ?? []).map(String).filter((id) => !already.has(id) && !applied.has(id));
        if (!due.length) continue;

        const candidates = await User.find({
            _id: { $in: due },
            isVerified: true,
            isBlocked: { $ne: true },
            isDeleted: { $ne: true },
        })
            .select("email name")
            .lean();

        const companyName = (job.company as { name?: string } | null)?.name;
        for (const candidate of candidates) {
            if (!candidate.email) continue;
            sendDeadlineReminderEmail(candidate, { _id: job._id, title: String(job.title ?? "A saved job"), companyName, deadline: job.deadline as Date });
            sent++;
        }
        // Record everyone who was due, so nobody is reminded twice (blocked or unverified users are skipped for good).
        await Job.updateOne({ _id: job._id }, { $addToSet: { deadlineRemindersSent: { $each: due } } });
    }
    return sent;
}
