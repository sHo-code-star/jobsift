import { Router } from "express";
import {
    getNotificationsController,
    getJobAlertSettings,
    getSocketTokenController,
    unsubscribeJobAlerts,
    updateJobAlertSettings,
    markAllNotificationsReadController,
    markNotificationReadController,
} from "../controllers/notification.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
const notificationRouter = Router();

notificationRouter.get(
    "/",
    setAuthorization,
    authecticationMiddleware,
    getNotificationsController
);
notificationRouter.get(
    "/socket-token",
    setAuthorization,
    authecticationMiddleware,
    getSocketTokenController
);
// Job alerts: the daily digest e-mail setting, and the e-mail's unsubscribe link.
notificationRouter.get("/job-alerts", setAuthorization, authecticationMiddleware, getJobAlertSettings);
notificationRouter.patch("/job-alerts", setAuthorization, authecticationMiddleware, updateJobAlertSettings);
notificationRouter.post("/job-alerts/unsubscribe", unsubscribeJobAlerts);

notificationRouter.patch(
    "/read-all",
    setAuthorization,
    authecticationMiddleware,
    markAllNotificationsReadController
);
notificationRouter.patch(
    "/:notificationId/read",
    setAuthorization,
    authecticationMiddleware,
    markNotificationReadController
);

export default notificationRouter;