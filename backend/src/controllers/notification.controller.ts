import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import Notification from "../models/notification.model";
import { syncNotificationsRead } from "../services/notify";
import customError from "../utils/customError";
import { socketTokenSecret } from "../utils/socketHandler";

export const getNotificationsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };
        if (!authUser?._id) return next(customError(401, "Unauthorized"));

        const notifications = await Notification.find({
            recipient: authUser._id,
        })
            .populate("sender", "name profilePicture")
            .sort({ createdAt: -1 })
            .limit(50); // latest 50 notifications

        res.status(200).json({
            success: true,
            message: "Notifications fetched successfully",
            data: notifications,
        });
    } catch (err) {
        next(err);
    }
};

export const markNotificationReadController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };
        if (!authUser?._id) return next(customError(401, "Unauthorized"));

        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.notificationId, recipient: authUser._id },
            { $set: { isRead: true } },
            { new: true }
        );
        if (!notification) return next(customError(404, "Notification not found"));
        syncNotificationsRead(req.io, String(authUser._id), { ids: [String(notification._id)] });

        res.status(200).json({ success: true, message: "Notification marked as read", data: notification });
    } catch (err) {
        next(err);
    }
};

export const markAllNotificationsReadController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };
        if (!authUser?._id) return next(customError(401, "Unauthorized"));

        await Notification.updateMany(
            { recipient: authUser._id, isRead: false },
            { $set: { isRead: true } }
        );
        syncNotificationsRead(req.io, String(authUser._id), { all: true });
        res.status(200).json({ success: true, message: "All notifications marked as read" });
    } catch (err) {
        next(err);
    }
};

/**
 * A one-minute token that lets the browser open a WebSocket straight to the
 * backend. The browser's login cookies belong to the frontend's domain, so they
 * are not sent on that direct connection.
 */
export const getSocketTokenController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };
        if (!authUser?._id) return next(customError(401, "Unauthorized"));
        const secret = socketTokenSecret();
        if (!secret) return next(customError(503, "Live updates are unavailable"));
        const token = jwt.sign({ id: String(authUser._id), purpose: "socket" }, secret, { expiresIn: "60s" });
        res.set("Cache-Control", "no-store");
        res.status(200).json({ success: true, message: "Socket token issued", data: { token } });
    } catch (err) {
        next(err);
    }
};