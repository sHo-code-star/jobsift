import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import Job from "../models/job.model";
import JobAlert from "../models/jobAlert.model";
import User from "../models/user.model";
import sendEmail from "../libs/sendEmail";
import { brandedEmail } from "./accountEmails";
import { MatchJob, MatchProfile, scoreJob } from "./jobScore";
import { notifyUser } from "./notify";

// A job is "relevant" when the candidate's match score for it is at least this.
export const ALERT_MIN_SCORE = 60;
// Gmail allows roughly 500 e-mails a day, and other mail (OTP codes,
// application updates) shares that allowance, so digests are capped.
export const DIGEST_EMAILS_PER_RUN = 300;
const DIGEST_JOBS_PER_EMAIL = 10;
const DIGEST_LOOKBACK_DAYS = 3;
// Digests go out once a day at this hour, Bangladesh time.
export const DIGEST_HOUR_DHAKA = 9;

const candidateFields = "skills experience about bio educations location jobPreferences";

/**
 * Finds candidates who match newly approved jobs, tells each one in the app
 * straight away, and queues the job for their daily e-mail digest.
 * Runs in the background after the admin's approval; errors are logged only.
 */
export async function alertMatchingCandidates(io: Server | undefined, jobIds: unknown[]) {
    try {
        const jobs = await Job.find({ _id: { $in: jobIds }, status: "published", isPublished: true })
            .populate("skillsRequired", "name")
            .populate("jobCategory", "name")
            .lean();
        if (!jobs.length) return { alerted: 0 };

        const candidates = await User.find({
            role: "candidate",
            isVerified: true,
            isBlocked: { $ne: true },
            isDeleted: { $ne: true },
        })
            .select(candidateFields)
            .limit(5000)
            .lean();

        let alerted = 0;
        for (const job of jobs) {
            for (const candidate of candidates) {
                const { matchPercent } = scoreJob(candidate as unknown as MatchProfile, job as unknown as MatchJob);
                if (matchPercent < ALERT_MIN_SCORE) continue;
                // The unique index stops a job being announced to someone twice.
                const created = await JobAlert.create({ user: candidate._id, job: job._id, score: matchPercent }).catch(() => null);
                if (!created) continue;
                alerted += 1;
                await notifyUser(io, {
                    recipient: candidate._id,
                    type: "job",
                    message: `New job for you: "${job.title}" (${matchPercent}% match)`,
                    link: `/job/${job._id}`,
                });
            }
        }
        return { alerted };
    } catch (error) {
        console.error("[job alerts] could not alert candidates", error);
        return { alerted: 0 };
    }
}

const unsubscribeSecret = () => (process.env.JWT_SECRET ? `${process.env.JWT_SECRET}:job-alerts` : undefined);

export function unsubscribeToken(userId: unknown) {
    const secret = unsubscribeSecret();
    return secret ? jwt.sign({ id: String(userId), purpose: "job-alerts" }, secret) : "";
}

/** Turns job-alert e-mails off from the link in a digest. Returns false for a bad link. */
export async function unsubscribeFromDigests(token: string) {
    try {
        const payload = jwt.verify(token, unsubscribeSecret()!) as { id?: string; purpose?: string };
        if (payload.purpose !== "job-alerts" || !payload.id) return false;
        await User.updateOne({ _id: payload.id }, { $set: { jobAlertEmails: false } });
        return true;
    } catch {
        return false;
    }
}

const siteUrl = (path: string) => (process.env.FRONTEND_URL || "https://jobsift.revexstudio.tech").replace(/\/$/, "") + path;

/** The hour in Bangladesh (UTC+6). */
export const dhakaHour = (now = new Date()) => new Date(now.getTime() + 6 * 60 * 60 * 1000).getUTCHours();

/**
 * Sends each candidate one e-mail listing the jobs that matched them since
 * their last digest (best matches first). Jobs that closed in the meantime
 * are left out. Safe to run more than once: sent alerts are marked.
 */
export async function sendJobAlertDigests(now = new Date()) {
    const since = new Date(now.getTime() - DIGEST_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    const pending = await JobAlert.find({ emailedAt: null, createdAt: { $gte: since } }).lean();
    if (!pending.length) return { sent: 0 };

    const byUser = new Map<string, typeof pending>();
    for (const alert of pending) {
        const key = String(alert.user);
        byUser.set(key, [...(byUser.get(key) ?? []), alert]);
    }

    const users = await User.find({
        _id: { $in: [...byUser.keys()] },
        jobAlertEmails: { $ne: false },
        isBlocked: { $ne: true },
        isDeleted: { $ne: true },
    }).select("email name").lean();

    const jobs = await Job.find({
        _id: { $in: [...new Set(pending.map((alert) => String(alert.job)))] },
        status: "published",
        isPublished: true,
        $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: now } }],
    })
        .select("title location employmentMode company")
        .populate("company", "name")
        .lean();
    const openJobs = new Map(jobs.map((job) => [String(job._id), job]));

    let sent = 0;
    for (const user of users) {
        if (sent >= DIGEST_EMAILS_PER_RUN) break;
        const alerts = byUser.get(String(user._id)) ?? [];
        const matches = alerts
            .filter((alert) => openJobs.has(String(alert.job)))
            .sort((a, b) => b.score - a.score)
            .slice(0, DIGEST_JOBS_PER_EMAIL);

        if (matches.length && user.email) {
            const count = matches.length;
            try {
                await sendEmail({
                    to: user.email,
                    subject: count === 1 ? "1 new job matches your profile" : `${count} new jobs match your profile`,
                    html: brandedEmail({
                        heading: `${count} new ${count === 1 ? "job matches" : "jobs match"} your profile`,
                        paragraphs: [
                            `Hi${user.name ? ` ${user.name}` : ""}, these jobs were approved on JobSift recently and match your profile.`,
                        ],
                        items: matches.map((alert) => {
                            const job = openJobs.get(String(alert.job))!;
                            const company = (job.company as unknown as { name?: string } | null)?.name;
                            return {
                                title: String(job.title),
                                detail: [`${alert.score}% match`, company, job.location, job.employmentMode].filter(Boolean).join(" · "),
                                path: `/job/${job._id}`,
                            };
                        }),
                        button: { label: "See all suggested jobs", path: "/suggested-jobs" },
                        footnote: "You get this daily digest because job alerts are on in your JobSift settings.",
                        unsubscribeUrl: siteUrl(`/unsubscribe?token=${encodeURIComponent(unsubscribeToken(user._id))}`),
                    }),
                });
                sent += 1;
            } catch {
                continue; // Leave these alerts for tomorrow's digest.
            }
        }
        // Mark everything handled for this person, including jobs that have since closed.
        await JobAlert.updateMany({ _id: { $in: alerts.map((alert) => alert._id) } }, { $set: { emailedAt: now } });
    }
    return { sent };
}
