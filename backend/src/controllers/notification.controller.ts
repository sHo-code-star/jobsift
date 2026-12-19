import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import Notification from "../models/notification.model";
import User from "../models/user.model";
import { unsubscribeFromDigests } from "../services/jobAlerts";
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
// ---------- Job alerts ----------

/** GET /notification/job-alerts - whether the daily job-alert e-mail is on. */
export const getJobAlertSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authUser = req.user as { _id?: string } | undefined;
        const user = await User.findById(authUser?._id).select("jobAlertEmails").lean();
        if (!user) return next(customError(404, "Account not found"));
        res.status(200).json({ success: true, message: "Job alert settings", data: { emails: user.jobAlertEmails !== false } });
    } catch (err) {
        next(err);
    }
};

/** PATCH /notification/job-alerts - turn the daily job-alert e-mail on or off. */
export const updateJobAlertSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authUser = req.user as { _id?: string } | undefined;
        if (typeof req.body?.emails !== "boolean") return next(customError(400, "Choose on or off"));
        await User.updateOne({ _id: authUser?._id }, { $set: { jobAlertEmails: req.body.emails } });
        res.status(200).json({ success: true, message: "Job alert settings saved", data: { emails: req.body.emails } });
    } catch (err) {
        next(err);
    }
};

/** POST /notification/job-alerts/unsubscribe - the link in a digest e-mail (no login needed). */
export const unsubscribeJobAlerts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const ok = await unsubscribeFromDigests(String(req.body?.token ?? ""));
        if (!ok) return next(customError(400, "This unsubscribe link is not valid."));
        res.status(200).json({ success: true, message: "You will no longer receive job alert e-mails." });
    } catch (err) {
        next(err);
    }
};
