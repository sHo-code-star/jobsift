import { Router } from "express";
import {
    sendMeetingInviteController,
    sendChatFileController,
    downloadChatFileController,
    getConversationMessagesController,
    getConversationsController,
    startConversationController,
    updateConversationStatusController,
} from "../controllers/chat.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import { chatFileUpload } from "../services/chatFiles";

const chatRouter = Router();
const authenticated = [setAuthorization, authecticationMiddleware];

chatRouter.get("/conversations", ...authenticated, getConversationsController);
chatRouter.post("/conversations", ...authenticated, startConversationController);
chatRouter.get("/conversations/:conversationId/messages", ...authenticated, getConversationMessagesController);
chatRouter.patch("/conversations/:conversationId/status", ...authenticated, updateConversationStatusController);
chatRouter.post("/conversations/:conversationId/meeting", ...authenticated, sendMeetingInviteController);
chatRouter.post("/conversations/:conversationId/files", ...authenticated, chatFileUpload, sendChatFileController);
chatRouter.get("/messages/:messageId/file", ...authenticated, downloadChatFileController);

export default chatRouter;
