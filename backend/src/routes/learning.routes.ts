import { Router } from "express";
import { createPractice, getCourse, listCourses } from "../controllers/learning.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import { requireFeature } from "../services/premium";

// Premium learning: anyone can see what the paths contain; reading them and
// AI practice need Learning Pro or JobSift Pro.
const learningRouter = Router();

learningRouter.get("/courses", listCourses);
learningRouter.get("/courses/:slug", setAuthorization, authecticationMiddleware, requireFeature("learning"), getCourse);
learningRouter.post("/practice", setAuthorization, authecticationMiddleware, createPractice);

export default learningRouter;
