import sendEmail from "../libs/sendEmail";

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => String(text ?? "").replace(/[&<>"']/g, (char) => entities[char]);
const siteUrl = (path = "") => (process.env.FRONTEND_URL || "https://jobsift.revexstudio.tech").replace(/\/$/, "") + path;

/** A simple branded email that renders well in Gmail and on phones. */
export function brandedEmail({ heading, paragraphs, button, footnote, items, unsubscribeUrl }: {
    heading: string;
    paragraphs: string[];
    button?: { label: string; path: string };
    footnote?: string;
    // Optional list of linked items, e.g. jobs in a digest.
    items?: { title: string; detail: string; path: string }[];
    // Shown as an "Unsubscribe" link in the footer (a full URL).
    unsubscribeUrl?: string;
}) {
    return `<!doctype html><html><body style="margin:0;background:#f4f5fb;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="background:#6d28d9;padding:16px 24px;color:#ffffff;font-size:20px;font-weight:bold"><img src="${escapeHtml(siteUrl("/logo-white.png"))}" alt="JobSift" width="125" height="40" style="display:block;border:0;height:40px;width:auto"></td></tr>
<tr><td style="padding:28px 24px">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a">${escapeHtml(heading)}</h1>
${paragraphs.map((text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155">${escapeHtml(text)}</p>`).join("")}
${(items ?? []).map((item) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;border:1px solid #e2e8f0;border-radius:12px"><tr><td style="padding:12px 14px"><a href="${escapeHtml(siteUrl(item.path))}" style="font-size:15px;font-weight:bold;color:#6d28d9;text-decoration:none">${escapeHtml(item.title)}</a><div style="margin-top:4px;font-size:13px;color:#64748b">${escapeHtml(item.detail)}</div></td></tr></table>`).join("")}
${button ? `<p style="margin:22px 0 6px"><a href="${escapeHtml(siteUrl(button.path))}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:10px">${escapeHtml(button.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 24px;background:#f8fafc;font-size:12px;line-height:1.5;color:#64748b">${escapeHtml(footnote ?? "You're receiving this because you have a JobSift account.")}${unsubscribeUrl ? ` <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b">Unsubscribe</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Sends in the background: a mail problem never blocks what the person was doing. */
function sendQuietly(message: Parameters<typeof sendEmail>[0]) {
    void sendEmail(message).catch(() => {
        console.error("[email] could not send", message.subject);
    });
}

export function sendWelcomeEmail(user: { email: string; name?: string; role?: string }) {
    const recruiter = user.role === "recruiter";
    sendQuietly({
        to: user.email,
        subject: "Welcome to JobSift",
        html: brandedEmail({
            heading: `Welcome to JobSift${user.name ? `, ${user.name}` : ""}!`,
            paragraphs: recruiter
                ? [
                    "Your recruiter account is ready.",
                    "Next, make sure your photo ID and company ID card are submitted so an admin can verify you. You can post jobs as soon as they're uploaded.",
                ]
                : [
                    "Your account is ready. Explore jobs, build your CV and see how well you match each role.",
                    "To apply for jobs, upload your NID, passport or driving licence once. You can apply as soon as an admin approves it.",
                ],
            button: recruiter ? { label: "Post a job", path: "/post-job" } : { label: "Explore jobs", path: "/find-jobs?page=1" },
        }),
    });
}

export function sendDocumentsReviewedEmail(user: { email: string; name?: string; role?: string }, decision: {
    approved: boolean;
    reason?: string;
    companyVerified?: boolean;
    licenceOnly?: boolean;
}) {
    const recruiter = user.role === "recruiter";
    const approvedText = recruiter
        ? decision.companyVerified
            ? "Your documents and your company's trade licence are approved. You now show the Verified badge, and your company shows the Verified company badge."
            : "Your documents are approved and your profile now shows the Verified badge. Add your company's trade licence any time to verify your company too."
        : "Your documents are approved. You can now apply for any job on JobSift.";
    sendQuietly({
        to: user.email,
        subject: decision.approved ? "Your JobSift documents are approved" : "Your JobSift documents need another look",
        html: brandedEmail({
            heading: decision.approved ? "You're verified" : decision.licenceOnly ? "Your trade licence wasn't approved" : "Your documents weren't approved",
            paragraphs: decision.approved
                ? [`Hi${user.name ? ` ${user.name}` : ""},`, approvedText]
                : [
                    `Hi${user.name ? ` ${user.name}` : ""},`,
                    decision.reason ? `Reason: ${decision.reason}` : "An admin couldn't approve what you uploaded.",
                    "Please upload a clear photo or scan again from the Identity verification page.",
                ],
            button: decision.approved
                ? recruiter ? { label: "Post a job", path: "/post-job" } : { label: "Find jobs", path: "/find-jobs?page=1" }
                : { label: "Upload again", path: "/verify-identity" },
        }),
    });
}

export function sendApplicationReceivedEmail(candidate: { email: string; name?: string; _id: unknown }, job: { title: string; companyName?: string }) {
    sendQuietly({
        to: candidate.email,
        subject: `Application sent: ${job.title}`,
        html: brandedEmail({
            heading: "Your application has been sent",
            paragraphs: [
                `Hi${candidate.name ? ` ${candidate.name}` : ""},`,
                `We've sent your application for "${job.title}"${job.companyName ? ` at ${job.companyName}` : ""} to the hiring team.`,
                "You'll get an email and a notification whenever they update your application.",
            ],
            button: { label: "Track your applications", path: `/profile/${String(candidate._id)}/applied-jobs` },
        }),
    });
}

export function sendDeadlineReminderEmail(
    candidate: { email: string; name?: string },
    job: { _id: unknown; title: string; companyName?: string; deadline: Date },
) {
    const when = new Date(job.deadline).toLocaleString("en-GB", {
        timeZone: "Asia/Dhaka",
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "numeric",
        minute: "2-digit",
    });
    sendQuietly({
        to: candidate.email,
        subject: `Closing soon: ${job.title}`,
        html: brandedEmail({
            heading: "A job you saved closes soon",
            paragraphs: [
                `Hi${candidate.name ? ` ${candidate.name}` : ""},`,
                `"${job.title}"${job.companyName ? ` at ${job.companyName}` : ""} stops accepting applications on ${when} (Bangladesh time).`,
                "If you're still interested, apply before the deadline.",
            ],
            button: { label: "View the job", path: `/job/${String(job._id)}` },
            footnote: "You're receiving this because you saved this job on JobSift.",
        }),
    });
}
