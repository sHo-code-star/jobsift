import { model, Schema, Types } from "mongoose";

const messageSchema = new Schema(
    {
        conversation: {
            type: Types.ObjectId,
            ref: "Conversation",
            required: true,
            index: true,
        },
        sender: {
            type: Types.ObjectId,
            ref: "User",
            required: true,
        },
        receiver: {
            type: Types.ObjectId,
            ref: "User",
            required: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
            maxlength: 4000,
        },
        // "meeting" messages are video interview invitations sent by the recruiter;
        // "file" messages carry a privately stored attachment;
        // "system" messages are automated notes the candidate can't reply to.
        kind: {
            type: String,
            enum: ["text", "meeting", "file", "system"],
            default: "text",
        },
        meeting: {
            type: new Schema({
                url: { type: String, required: true },
                startsAt: { type: Date, required: true },
                durationMinutes: { type: Number, default: 30 },
                note: { type: String, maxlength: 500 },
            }, { _id: false }),
            required: false,
        },
        attachment: {
            type: new Schema({
                publicId: { type: String, required: true },
                resourceType: { type: String, required: true },
                format: String,
                name: { type: String, required: true, maxlength: 200 },
                size: Number,
                mimeType: String,
            }, { _id: false }),
            required: false,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        sentAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

const Message = model("Message", messageSchema);
export default Message;
