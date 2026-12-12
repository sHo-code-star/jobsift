import { Server } from "socket.io";
import { Types } from "mongoose";
import Conversation from "../models/conversation.model";
import Message from "../models/message.model";

type ConversationLike = { _id: unknown; recruiter: unknown; candidateCanReply?: boolean | null };

/** Candidates may write only after the recruiter has sent a real message. */
export async function candidateMayReply(conversation: ConversationLike) {
    if (conversation.candidateCanReply) return true;
    const recruiterWrote = await Message.exists({
        conversation: conversation._id,
        sender: conversation.recruiter,
        kind: { $ne: "system" },
    });
    if (recruiterWrote) {
        await Conversation.updateOne({ _id: conversation._id }, { $set: { candidateCanReply: true } });
        return true;
    }
    return false;
}

export const REPLY_LOCKED_MESSAGE = "You can reply once the recruiter sends you a message.";

/** Called whenever the recruiter sends a real message: unlocks replies for the candidate. */
export async function unlockCandidateReplies(conversationId: unknown, io?: Server, candidateId?: unknown, recruiterId?: unknown) {
    const result = await Conversation.updateOne({ _id: conversationId, candidateCanReply: { $ne: true } }, { $set: { candidateCanReply: true } });
    if (result.modifiedCount && io) {
        const update = { conversationId: String(conversationId), candidateCanReply: true };
        if (candidateId) io.to(String(candidateId)).emit("chat:conversation-updated", update);
        if (recruiterId) io.to(String(recruiterId)).emit("chat:conversation-updated", update);
    }
}

/**
 * When a recruiter approves an application, the candidate gets an automated note in
 * their inbox. They can't reply to it; the recruiter writes first.
 */
export async function postApprovalMessage(options: {
    io?: Server;
    jobId: unknown;
    jobTitle: string;
    applicationId: unknown;
    recruiterId: unknown;
    candidateId: unknown;
}) {
    const { io, jobId, jobTitle, applicationId, recruiterId, candidateId } = options;
    let conversation = await Conversation.findOne({ job: jobId, candidate: candidateId });
    let created = false;
    if (!conversation) {
        try {
            conversation = await Conversation.create({
                job: jobId,
                applicationId,
                candidate: candidateId,
                recruiter: recruiterId,
                startedBy: recruiterId,
                status: "open",
                candidateCanReply: false,
            });
            created = true;
        } catch {
            conversation = await Conversation.findOne({ job: jobId, candidate: candidateId });
        }
    }
    if (!conversation) return;

    const content = `🎉 Your application for "${jobTitle}" has been approved. The recruiter will contact you shortly.`;
    const message = await Message.create({
        conversation: conversation._id,
        sender: recruiterId,
        receiver: candidateId,
        content,
        kind: "system",
    });
    conversation.lastMessage = content;
    conversation.lastMessageAt = new Date();
    if (conversation.status !== "open") conversation.status = "open";
    await conversation.save();

    if (io) {
        if (created) {
            await conversation.populate([
                { path: "recruiter", select: "name profilePicture" },
                { path: "candidate", select: "name profilePicture" },
                { path: "job", select: "title company", populate: { path: "company", select: "name logo" } },
            ]);
            io.to(String(candidateId)).emit("chat:conversation", conversation);
            io.to(String(recruiterId)).emit("chat:conversation", conversation);
        }
        await message.populate("sender", "name profilePicture");
        const data = message.toObject();
        io.to(String(candidateId)).emit("chat:message", data);
        io.to(String(recruiterId)).emit("chat:message", data);
    }
}

/** Sets the reply flag on older conversations where the recruiter already wrote. Safe on every start. */
export async function syncReplyPermissions() {
    const conversations = await Conversation.find({ candidateCanReply: { $ne: true } }).select("_id recruiter").lean();
    for (const conversation of conversations) {
        await candidateMayReply(conversation as unknown as ConversationLike);
    }
}

export const isObjectId = (value: unknown) => Types.ObjectId.isValid(String(value));
