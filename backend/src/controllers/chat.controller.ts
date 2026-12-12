import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import Conversation from "../models/conversation.model";
import Job from "../models/job.model";
import Message from "../models/message.model";
import Notification from "../models/notification.model";
import User from "../models/user.model";
import customError from "../utils/customError";
import { toWebUrl } from "../utils/webUrl";
import { candidateMayReply, REPLY_LOCKED_MESSAGE, unlockCandidateReplies } from "../services/chatRules";
import { ChatAttachment, signedChatFileUrl, storeChatFile } from "../services/chatFiles";

interface ChatRequest extends Request {
    io?: any;
}

type ChatUser = { _id: string | Types.ObjectId; role?: string; name?: string };
const conversationPopulation = [
    { path: "job", select: "title company", populate: { path: "company", select: "name logo" } },
    { path: "recruiter", select: "name profilePicture" },
    { path: "candidate", select: "name profilePicture" },
];

const getChatUser = (req: Request) => req.user as unknown as ChatUser | undefined;
const isParticipant = (conversation: any, userId: string) =>
    String(conversation.recruiter) === userId || String(conversation.candidate) === userId;

export const getConversationsController = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        const userId = String(user._id);
        if (!["candidate", "recruiter"].includes(user.role ?? "")) return next(customError(403, "Chat is available to candidates and recruiters"));

        const field = user.role === "recruiter" ? "recruiter" : "candidate";
        const conversations = await Conversation.find({ [field]: userId })
            .populate(conversationPopulation)
            .sort({ lastMessageAt: -1, createdAt: -1 })
            .limit(100);
        const unreadCounts = conversations.length ? await Message.aggregate([
            { $match: { conversation: { $in: conversations.map((conversation) => conversation._id) }, receiver: new Types.ObjectId(userId), isRead: false } },
            { $group: { _id: "$conversation", count: { $sum: 1 } } },
        ]) : [];
        const unreadByConversation = new Map(unreadCounts.map((item) => [String(item._id), item.count]));
        const replyAllowed = await Promise.all(conversations.map((conversation) =>
            candidateMayReply({ _id: conversation._id, recruiter: (conversation.recruiter as { _id?: unknown })?._id ?? conversation.recruiter, candidateCanReply: conversation.candidateCanReply })
        ));

        res.status(200).json({
            success: true,
            message: "Conversations fetched",
            data: conversations.map((conversation, index) => ({
                ...conversation.toObject(),
                candidateCanReply: replyAllowed[index],
                unreadCount: unreadByConversation.get(String(conversation._id)) ?? 0,
            })),
        });
    } catch (error) {
        next(error);
    }
};

export const startConversationController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        if (user.role !== "recruiter") return next(customError(403, "Only a recruiter can start a conversation"));

        const { jobId, applicationId } = req.body as { jobId?: string; applicationId?: string };
        if (!jobId || !applicationId) return next(customError(400, "Job and applicant are required"));
        const job = await Job.findById(jobId);
        if (!job) return next(customError(404, "Job not found"));
        if (String(job.recruiter) !== String(user._id)) return next(customError(403, "You can only contact applicants for your own job posts"));

        const applicants = job.applicants as any[];
        const applicant = applicants.find((entry) => String(entry._id) === String(applicationId));
        if (!applicant) return next(customError(404, "Application not found"));

        let candidateId = applicant.candidateId ? String(applicant.candidateId) : "";
        if (!candidateId) {
            let candidates = await User.find({ "appliedJobs.jobId": job._id, role: "candidate" }).select("_id").limit(2);
            if (candidates.length !== 1) {
                candidates = await User.find({ name: applicant.user, "appliedJobs.jobId": job._id, role: "candidate" }).select("_id").limit(2);
            }
            if (candidates.length !== 1) return next(customError(409, "This application cannot be safely linked to a candidate account"));
            candidateId = String(candidates[0]._id);
            applicant.candidateId = candidates[0]._id;
            await job.save();
        }

        const candidate = await User.findById(candidateId).select("_id role");
        if (!candidate || candidate.role !== "candidate") return next(customError(404, "Candidate account not found"));

        let conversation = await Conversation.findOne({ job: job._id, candidate: candidate._id });
        let created = false;
        if (!conversation) {
            conversation = await Conversation.create({
                job: job._id,
                applicationId: applicant._id,
                candidate: candidate._id,
                recruiter: user._id,
                startedBy: user._id,
                status: "open",
            });
            created = true;
        }
        await conversation.populate(conversationPopulation);

        if (created) {
            try {
                const notification = await Notification.create({
                    sender: user._id,
                    recipient: candidate._id,
                    message: `${user.name || "A recruiter"} started a conversation about ${job.title}.`,
                    type: "message",
                    link: `/profile/${candidate._id}/messages?conversation=${conversation._id}`,
                });
                await notification.populate("sender", "name profilePicture");
                req.io?.to(String(candidate._id)).emit("new_notification", { notification });
            } catch (notificationError) {
                console.error("Conversation created, but candidate notification failed:", notificationError);
            }
            req.io?.to(String(candidate._id)).emit("chat:conversation", conversation);
            req.io?.to(String(user._id)).emit("chat:conversation", conversation);
        }

        res.status(created ? 201 : 200).json({
            success: true,
            message: created ? "Conversation started" : "Conversation already exists",
            data: conversation,
        });
    } catch (error: any) {
        if (error?.code === 11000) {
            try {
                const conversation = await Conversation.findOne({ job: req.body.jobId, applicationId: req.body.applicationId }).populate(conversationPopulation);
                if (conversation) return res.status(200).json({ success: true, message: "Conversation already exists", data: conversation });
            } catch (lookupError) {
                return next(lookupError);
            }
        }
        next(error);
    }
};

export const getConversationMessagesController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        const conversation = await Conversation.findById(req.params.conversationId);
        if (!conversation) return next(customError(404, "Conversation not found"));
        const userId = String(user._id);
        if (!isParticipant(conversation, userId)) return next(customError(403, "You do not have access to this conversation"));

        const readResult = await Message.updateMany(
            { conversation: conversation._id, receiver: user._id, isRead: false },
            { $set: { isRead: true } }
        );
        if (readResult.modifiedCount > 0) {
            const otherUserId = String(conversation.recruiter) === userId ? String(conversation.candidate) : String(conversation.recruiter);
            req.io?.to(otherUserId).emit("chat:read-receipt", { conversationId: String(conversation._id), readerId: userId });
        }
        const messages = await Message.find({ conversation: conversation._id })
            .populate("sender", "name profilePicture")
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json({ success: true, message: "Messages fetched", data: messages.reverse() });
    } catch (error) {
        next(error);
    }
};

export const updateConversationStatusController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        if (user.role !== "recruiter") return next(customError(403, "Only the recruiter can end or reopen a conversation"));
        const { status } = req.body as { status?: string };
        if (status !== "open" && status !== "closed") return next(customError(400, "Choose open or closed status"));

        const conversation = await Conversation.findById(req.params.conversationId);
        if (!conversation) return next(customError(404, "Conversation not found"));
        if (String(conversation.recruiter) !== String(user._id)) return next(customError(403, "Only the conversation recruiter can change its status"));
        const recruiterId = String(conversation.recruiter);
        const candidateId = String(conversation.candidate);

        conversation.status = status;
        conversation.closedAt = status === "closed" ? new Date() : undefined;
        conversation.closedBy = status === "closed" ? user._id as any : undefined;
        await conversation.save();
        await conversation.populate(conversationPopulation);

        const update = { conversationId: String(conversation._id), status, conversation };
        req.io?.to(recruiterId).emit("chat:conversation-updated", update);
        req.io?.to(candidateId).emit("chat:conversation-updated", update);

        try {
            const jobTitle = typeof conversation.job === "object" && "title" in conversation.job
                ? String((conversation.job as any).title)
                : "your application";
            const notification = await Notification.create({
                sender: recruiterId,
                recipient: candidateId,
                message: status === "closed"
                    ? `The recruiter ended the conversation about ${jobTitle}.`
                    : `The recruiter reopened the conversation about ${jobTitle}.`,
                type: "message",
                link: `/profile/${candidateId}/messages?conversation=${conversation._id}`,
            });
            await notification.populate("sender", "name profilePicture");
            req.io?.to(candidateId).emit("new_notification", { notification });
        } catch (notificationError) {
            console.error("Conversation status saved, but candidate notification failed:", notificationError);
        }

        res.status(200).json({ success: true, message: status === "closed" ? "Conversation ended" : "Conversation reopened", data: conversation });
    } catch (error) {
        next(error);
    }
};


// Video call links people can join from the invitation.
const meetingHosts = ["meet.google.com", "zoom.us", "us02web.zoom.us", "us04web.zoom.us", "us05web.zoom.us", "us06web.zoom.us", "teams.microsoft.com", "calendly.com"];

/** The recruiter sends a video interview invitation (date, time and meeting link) into the chat. */
export const sendMeetingInviteController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        if (user.role !== "recruiter") return next(customError(403, "Only recruiters can send video interview invitations"));

        const { url, startsAt, durationMinutes, note } = req.body as {
            url?: string; startsAt?: string; durationMinutes?: number; note?: string;
        };
        let meetingUrl: URL;
        try {
            meetingUrl = new URL(toWebUrl(url) ?? "");
        } catch {
            return next(customError(400, "Paste a valid meeting link, e.g. a Google Meet link"));
        }
        if (meetingUrl.protocol !== "https:" || !meetingHosts.includes(meetingUrl.hostname)) {
            return next(customError(400, "Use a Google Meet, Zoom, Teams or Calendly link"));
        }
        const start = new Date(String(startsAt ?? ""));
        if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() - 5 * 60 * 1000) {
            return next(customError(400, "Choose a date and time in the future"));
        }
        const duration = [15, 30, 45, 60, 90].includes(Number(durationMinutes)) ? Number(durationMinutes) : 30;
        const cleanNote = typeof note === "string" ? note.trim().slice(0, 500) : "";

        const conversation = await Conversation.findById(req.params.conversationId);
        if (!conversation) return next(customError(404, "Conversation not found"));
        if (String(conversation.recruiter) !== String(user._id)) {
            return next(customError(403, "Only the recruiter in this conversation can send an invitation"));
        }
        if (conversation.status !== "open") return next(customError(400, "Reopen the conversation to send an invitation"));

        const recipientId = String(conversation.candidate);
        const content = `Video interview invitation: ${start.toISOString()} (${duration} min) ${meetingUrl.toString()}`;
        const message = await Message.create({
            conversation: conversation._id,
            sender: user._id,
            receiver: recipientId,
            content,
            kind: "meeting",
            meeting: { url: meetingUrl.toString(), startsAt: start, durationMinutes: duration, note: cleanNote || undefined },
        });
        conversation.lastMessage = "📹 Video interview invitation";
        conversation.lastMessageAt = new Date();
        await conversation.save();
        await message.populate("sender", "name profilePicture");

        const messageData = message.toObject();
        req.io?.to(String(user._id)).emit("chat:message", messageData);
        req.io?.to(recipientId).emit("chat:message", messageData);
        await unlockCandidateReplies(conversation._id, req.io, conversation.candidate, conversation.recruiter);

        try {
            const notification = await Notification.create({
                sender: user._id,
                recipient: recipientId,
                message: `${user.name || "A recruiter"} invited you to a video interview.`,
                type: "message",
                link: `/profile/${recipientId}/messages?conversation=${conversation._id}`,
            });
            await notification.populate("sender", "name profilePicture");
            req.io?.to(recipientId).emit("new_notification", { notification });
        } catch (notificationError) {
            console.error("Invitation sent, but notification failed:", notificationError);
        }

        res.status(201).json({ success: true, data: messageData });
    } catch (error) {
        next(error);
    }
};

const formatSize = (bytes: number) => bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Either person in a conversation can send one file (CV, certificate, offer letter…). */
export const sendChatFileController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        const file = req.file;
        if (!file) return next(customError(400, "Choose a file to send"));

        const conversation = await Conversation.findById(req.params.conversationId);
        if (!conversation) return next(customError(404, "Conversation not found"));
        const userId = String(user._id);
        const isRecruiter = String(conversation.recruiter) === userId;
        if (!isRecruiter && String(conversation.candidate) !== userId) {
            return next(customError(403, "You are not part of this conversation"));
        }
        if (conversation.status !== "open") return next(customError(400, "This conversation is closed"));
        if (!isRecruiter && !(await candidateMayReply(conversation))) return next(customError(403, REPLY_LOCKED_MESSAGE));

        const attachment = await storeChatFile(file, String(conversation._id));
        const caption = typeof req.body?.content === "string" ? req.body.content.trim().slice(0, 1000) : "";
        const recipientId = String(isRecruiter ? conversation.candidate : conversation.recruiter);
        const message = await Message.create({
            conversation: conversation._id,
            sender: user._id,
            receiver: recipientId,
            content: caption || `📎 ${attachment.name} (${formatSize(attachment.size)})`,
            kind: "file",
            attachment,
        });
        conversation.lastMessage = `📎 ${attachment.name}`;
        conversation.lastMessageAt = new Date();
        await conversation.save();
        await message.populate("sender", "name profilePicture");

        const messageData = message.toObject();
        req.io?.to(userId).emit("chat:message", messageData);
        req.io?.to(recipientId).emit("chat:message", messageData);
        if (isRecruiter) await unlockCandidateReplies(conversation._id, req.io, conversation.candidate, conversation.recruiter);

        try {
            const notification = await Notification.create({
                sender: user._id,
                recipient: recipientId,
                message: `${user.name || "Someone"} sent you a file: ${attachment.name}`,
                type: "message",
                link: `/profile/${recipientId}/messages?conversation=${conversation._id}`,
            });
            await notification.populate("sender", "name profilePicture");
            req.io?.to(recipientId).emit("new_notification", { notification });
        } catch (notificationError) {
            console.error("File sent, but notification failed:", notificationError);
        }

        res.status(201).json({ success: true, data: messageData });
    } catch (error) {
        next(error);
    }
};

/** Opens a chat file for the two people in the conversation only. */
export const downloadChatFileController = async (req: ChatRequest, res: Response, next: NextFunction) => {
    try {
        const user = getChatUser(req);
        if (!user?._id) return next(customError(401, "Authentication required"));
        if (!Types.ObjectId.isValid(String(req.params.messageId))) return next(customError(404, "File not found"));
        const message = await Message.findById(req.params.messageId).lean();
        if (!message?.attachment) return next(customError(404, "File not found"));
        const userId = String(user._id);
        if (String(message.sender) !== userId && String(message.receiver) !== userId) {
            return next(customError(403, "You can't open this file"));
        }
        const url = signedChatFileUrl(message.attachment as ChatAttachment);
        if (req.query.format === "json") {
            res.status(200).json({ success: true, data: { url, name: message.attachment.name } });
            return;
        }
        res.redirect(302, url);
    } catch (error) {
        next(error);
    }
};
