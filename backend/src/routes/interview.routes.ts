import { Router } from "express";
import {
    createInterviewFeedback,
    deleteInterview,
    generateInterview,
    getInterview,
    listMyInterviews,
} from "../controllers/interview.controller";
import { getMyInterviewQuota } from "../controllers/payment.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";

const interViewRouter = Router();

// Every mock interview route needs a signed-in, active account.
interViewRouter.use(setAuthorization, authecticationMiddleware);

interViewRouter.get("/", listMyInterviews);
interViewRouter.get("/quota", getMyInterviewQuota);
interViewRouter.post("/generate", generateInterview);
interViewRouter.get("/:interviewId", getInterview);
interViewRouter.post("/:interviewId/feedback", createInterviewFeedback);
interViewRouter.delete("/:interviewId", deleteInterview);

export default interViewRouter;