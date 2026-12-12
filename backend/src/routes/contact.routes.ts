import { Router } from "express";
import rateLimit from "express-rate-limit";
import sendEmail from "../libs/sendEmail";
import { brandedEmail } from "../services/accountEmails";
import customError from "../utils/customError";

const router = Router();

// A few messages per visitor per hour is plenty, and keeps spam out of the inbox.
const contactLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const visitor = String(req.headers["x-jobsift-visitor-ip"] ?? "").trim();
        return /^[\da-f.:]{3,45}$/i.test(visitor) ? `${req.ip}|${visitor}` : req.ip!;
    },
    message: { success: false, message: "You've sent several messages already. Please try again in an hour." },
});

const topics = ["General question", "Help with my account", "Recruiting on JobSift", "Report a problem", "Partnership"];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post("/", contactLimiter, async (req, res, next) => {
    try {
        const { name, email, topic, message, website } = req.body ?? {};
        // Hidden field that only bots fill in.
        if (typeof website === "string" && website.trim()) {
            res.json({ success: true, message: "Thanks! We'll get back to you soon." });
            return;
        }
        const cleanName = typeof name === "string" ? name.trim().slice(0, 100) : "";
        const cleanEmail = typeof email === "string" ? email.trim().toLowerCase().slice(0, 200) : "";
        const cleanTopic = topics.includes(topic) ? topic : "General question";
        const cleanMessage = typeof message === "string" ? message.trim() : "";
        if (!cleanName) throw customError(400, "Please tell us your name");
        if (!emailPattern.test(cleanEmail)) throw customError(400, "Please enter a valid email address");
        if (cleanMessage.length < 10) throw customError(400, "Please write a little more (at least 10 characters)");
        if (cleanMessage.length > 3000) throw customError(400, "Messages can be up to 3,000 characters");

        const inbox = process.env.CONTACT_INBOX || process.env.SMTP_SENDER || "jobsift923@gmail.com";
        await sendEmail({
            to: inbox,
            replyTo: cleanEmail,
            subject: `[JobSift contact] ${cleanTopic} from ${cleanName}`,
            html: brandedEmail({
                heading: `New message: ${cleanTopic}`,
                paragraphs: [`From: ${cleanName} <${cleanEmail}>`, ...cleanMessage.split(/\n{2,}/)],
                footnote: "Sent from the contact form on JobSift. Reply to this email to answer them.",
            }),
        });
        res.json({ success: true, message: "Thanks! We'll get back to you soon." });
    } catch (error) {
        next(error);
    }
});

export default router;
