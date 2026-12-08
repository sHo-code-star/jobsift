import { Server } from "socket.io";
import Notification from "../models/notification.model";

export type NotificationType = "job" | "application" | "interview" | "system" | "message";

/**
 * Save a notification and push it to every open tab of the recipient over
 * Socket.IO (each user's sockets join a room named after their user ID).
 * Failures are logged, never thrown: a missed notification must not undo the
 * action that caused it.
 */
export async function notifyUser(
    io: Server | undefined,
    input: {
        // ObjectIds or strings; stored as IDs.
        recipient: { toString(): string };
        sender?: { toString(): string };
        message: string;
        type: NotificationType;
        link?: string;
    },
) {
    try {
        const notification = await Notification.create({
            ...input,
            recipient: String(input.recipient),
            sender: input.sender ? String(input.sender) : undefined,
        });
        await notification.populate("sender", "name profilePicture");
        io?.to(String(input.recipient)).emit("new_notification", { notification });
        return notification;
    } catch (error) {
        console.error("Notification could not be delivered:", error);
        return null;
    }
}

/** Tell the user's other tabs that notifications were read, so badges stay in sync. */
export function syncNotificationsRead(
    io: Server | undefined,
    userId: string,
    payload: { ids: string[] } | { all: true },
) {
    io?.to(userId).emit("notifications:read", payload);
}