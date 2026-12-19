// The Express app and Socket.IO server, without connecting or listening, so
// tests can load it.
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express, { Request, Response } from "express";
import rateLimit from "express-rate-limit";
import userAgent from "express-useragent";
import http from "http";
import morgan from "morgan";
import { Server } from "socket.io";

import "./config/googleSIgnStrategy";
import globalErrorHandler from "./middlewares/globalError.middleware";

// Routers
import adminRouter from "./routes/admin.routes";
import chatRouter from "./routes/chat.routes";
import companyRouter from "./routes/compnay.routes";
import imageRouter from "./routes/image.routes";
import interViewRouter from "./routes/interview.routes";
import learningRouter from "./routes/learning.routes";
import { jobsiftPayRouter, paymentRouter, premiumRouter, sslcommerzCallbackRouter } from "./routes/payment.routes";
import jobRouter from "./routes/job.routes";
import jobCategoryRouter from "./routes/jobCategory.routes";
import matchjobRoute from "./routes/matchJob.routes";
import notificationRouter from "./routes/notification.routes";
import resumeRouter from "./routes/resume.routes";
import analyzeRouter from "./routes/resumeAnalyze.route";
import skillRouter from "./routes/skill.routes";
import identityRouter from "./routes/identity.routes";
import contactRouter from "./routes/contact.routes";
import uploadRouter from "./routes/uploadResume.routes";
import userRouter from "./routes/user.routes";
import socketHandler from "./utils/socketHandler";

dotenv.config();

const app = express();

// Browser origins allowed to call the API directly. Most browser traffic goes
// through the frontend's /api/backend gateway (server to server, no CORS), so
// this list only needs the real frontend domain and local development.
// Extra origins can be added without a code change: ALLOWED_ORIGINS=https://a.com,https://b.com
const allowedOrigins = Array.from(
    new Set(
        [
            "http://localhost:3000",
            "https://jobsift.revexstudio.tech",
            process.env.FRONTEND_URL,
            ...(process.env.ALLOWED_ORIGINS ?? "").split(","),
        ]
            .map((origin) => origin?.trim().replace(/\/+$/, ""))
            .filter((origin): origin is string => Boolean(origin)),
    ),
);

// SSLCommerz returns the customer with a form POST from its own domain, which
// the CORS list below would refuse, so its callbacks are handled first.
app.set("trust proxy", 1);
app.use("/payment/sslcommerz", sslcommerzCallbackRouter);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true,
    }),
);

// Mock interview transcripts can be longer than the default 100kb body limit.
app.use("/interview", express.json({ limit: "1mb" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan("tiny"));
app.use(userAgent.express());

interface limiterReq extends Request {
    user?: Record<string, any>;
}

// The website's server calls this API for every visitor, so it passes the visitor's
// address along. Each visitor gets their own allowance, and each real source
// address (including the website's server) has a much larger overall cap, so a
// made-up header can't be used to get around the limits.
const visitorKey = (req: Request) => {
    const visitor = String(req.headers["x-jobsift-visitor-ip"] ?? "").trim();
    return /^[\da-f.:]{3,45}$/i.test(visitor) ? `${req.ip}|${visitor}` : req.ip!;
};

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    message: { error: "Too many requests, please try again later!" },
    standardHeaders: true,
    legacyHeaders: true,
    keyGenerator: visitorKey,
});

const sourceLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20000,
    message: { error: "Too many requests, please try again later!" },
    standardHeaders: false,
    legacyHeaders: false,
    keyGenerator: (req: Request) => req.ip!,
});

app.use(sourceLimiter);
app.use(limiter);

app.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        status: 200,
        message: "JobSift API is running and healthy 🚀",
    });
});

app.get("/health", (req: Request, res: Response) => {
    res.status(200).json({
        status: 200,
        message: "JobSift API is healthy 💪",
    });
});

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
    },
});

app.use((req: any, res, next) => {
    req.io = io;
    next();
});

app.use("/auth", userRouter);
app.use("/admin", adminRouter);
app.use("/identity", identityRouter);
app.use("/contact", contactRouter);
app.use("/job-category", jobCategoryRouter);
app.use("/skill", skillRouter);
app.use("/job", jobRouter);
app.use("/company", companyRouter);
app.use("/chat", chatRouter);
app.use("/resume", resumeRouter);
app.use("/image", imageRouter);
app.use("/analyze", analyzeRouter);
app.use("/match-job", matchjobRoute);
app.use("/upload-resume", uploadRouter);
app.use("/notification", notificationRouter);
app.use("/interview", interViewRouter);
app.use("/payment", paymentRouter);
app.use("/premium", premiumRouter);
app.use("/jobsift-pay", jobsiftPayRouter);
app.use("/learning", learningRouter);

app.use(globalErrorHandler);

socketHandler(io);

export { app, io, server };
