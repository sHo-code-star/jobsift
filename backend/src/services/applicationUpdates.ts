import { Types } from "mongoose";
import { Server } from "socket.io";
import sendEmail from "../libs/sendEmail";
import Job from "../models/job.model";
import Notification from "../models/notification.model";
import User from "../models/user.model";

type ApplicationUpdate = {
    _id: Types.ObjectId;
    candidate: Types.ObjectId;
    sender: Types.ObjectId;
    title: string;
    status: string;
    note?: string;
    attempts: number;
    notified: boolean;
    emailed: boolean;
};

const stageLabels: Record<string, string> = {
    reviewing: "in review",
    shortlisted: "shortlisted",
    interview: "at the interview stage",
    offered: "at the offer stage",
    hired: "hired",
};

const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => htmlEntities[char]);

async function deliver(jobId: Types.ObjectId, update: ApplicationUpdate, io?: Server) {
    const filter = { _id: jobId, "applicationUpdates._id": update._id };
    const candidate = await User.findOne({ _id: update.candidate, isDeleted: { $ne: true } }).select("email");
    if (!candidate) {
        await Job.updateOne(filter, { $pull: { applicationUpdates: { _id: update._id } } }, { timestamps: false });
        return;
    }
    const message = update.status === "rejected"
        ? `Your application for "${update.title}" was not selected.`
        : `Your application for "${update.title}" is now ${stageLabels[update.status] ?? update.status}.`;
    const link = `/profile/${update.candidate}/applied-jobs`;

    if (!update.notified) {
        const notification = await Notification.findOneAndUpdate(
            { _id: update._id },
            { $setOnInsert: {
                sender: update.sender, recipient: update.candidate, message, link,
                type: update.status === "interview" ? "interview" : "application",
            } },
            { upsert: true, new: true }
        ).populate("sender", "name profilePicture");
        await Job.updateOne(filter, { $set: { "applicationUpdates.$.notified": true } }, { timestamps: false });
        io?.to(String(update.candidate)).emit("new_notification", { notification });
    }

    if (!update.emailed) {
        const applicationUrl = (process.env.FRONTEND_URL || "").replace(/\/$/, "") + link;
        await sendEmail({
            to: candidate.email,
            subject: "JobSift application status update",
            html: `<p>${escapeHtml(message)}</p>${update.note ? `<p>${escapeHtml(update.note)}</p>` : ""}<p><a href="${escapeHtml(applicationUrl)}">View your application</a></p>`,
            messageId: `<application-${update._id}@jobsift>`,
        });
        await Job.updateOne(filter, { $set: { "applicationUpdates.$.emailed": true } }, { timestamps: false });
    }

    await Job.updateOne(filter, { $pull: { applicationUpdates: { _id: update._id } } }, { timestamps: false });
}

let flushing = false;

export async function flushApplicationUpdates(io?: Server) {
    if (flushing) return;
    flushing = true;
    try {
        for (let processed = 0; processed < 20; processed++) {
            const now = new Date();
            const job = await Job.findOneAndUpdate(
                { applicationUpdates: { $elemMatch: { nextAttemptAt: { $lte: now } } } },
                { $set: { "applicationUpdates.$.nextAttemptAt": new Date(now.getTime() + 120000) } },
                { timestamps: false }
            ).select("+applicationUpdates").lean<{ _id: Types.ObjectId; applicationUpdates: (ApplicationUpdate & { nextAttemptAt: Date })[] }>();
            if (!job) break;
            const update = job.applicationUpdates.find((entry) => entry.nextAttemptAt <= now);
            if (!update) break;

            try {
                await deliver(job._id, update, io);
            } catch {
                const delay = Math.min(60, 2 ** update.attempts) * 60000;
                await Job.updateOne(
                    { _id: job._id, "applicationUpdates._id": update._id },
                    {
                        $set: { "applicationUpdates.$.nextAttemptAt": new Date(Date.now() + delay) },
                        $inc: { "applicationUpdates.$.attempts": 1 },
                    },
                    { timestamps: false }
                );
                console.error("Application update delivery scheduled for retry", String(update._id));
            }
        }
    } catch {
        console.error("Application update delivery interrupted. The queue will be checked again.");
    } finally {
        flushing = false;
    }
}