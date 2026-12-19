import { convert } from "html-to-text";
import { NextFunction, Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import gemini, { getGeminiApiKey } from "../config/gemini";
import InterViewModel from "../models/interview.model";
import Job from "../models/job.model";
import customError from "../utils/customError";
import { publishedJobFilter } from "../utils/jobVisibility";
import { InterviewBilling, returnInterview, useInterview } from "../services/interviewQuota";

const INTERVIEW_TYPES = ["technical", "behavioural", "mixed"] as const;
const MIN_QUESTIONS = 3;
const MAX_QUESTIONS = 10;
const FEEDBACK_CATEGORIES = [
    "Communication Skills",
    "Technical Knowledge",
    "Problem Solving",
    "Role Fit",
    "Confidence and Clarity",
];

const authUserId = (req: Request) =>
    String((req.user as { _id?: unknown } | undefined)?._id ?? "");

const clean = (value: unknown, max: number) =>
    String(value ?? "")
        .replace(/[\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max);

// Gemini sometimes wraps JSON in prose or code fences; pull out the first JSON value.
function parseModelJson(raw: string, kind: "array" | "object") {
    const text = raw.replace(/```(?:json)?/gi, "").trim();
    try {
        return JSON.parse(text);
    } catch {
        const match =
            kind === "array"
                ? text.match(/\[[\s\S]*\]/)
                : text.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("Model did not return JSON");
        return JSON.parse(match[0]);
    }
}

const clampScore = (value: unknown) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
};

const toStringList = (value: unknown, maxItems: number) =>
    (Array.isArray(value) ? value : [])
        .map((item) => clean(item, 500))
        .filter(Boolean)
        .slice(0, maxItems);

/** POST /interview/generate - create a mock interview for a published job. */
export const generateInterview = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    const userId = authUserId(req);
    // Set once an interview is taken from the allowance; given back if anything fails.
    let billing: InterviewBilling | null = null;
    try {
        if ((req.user as { role?: string })?.role !== "candidate") {
            return next(
                customError(403, "Only candidates can practise mock interviews."),
            );
        }

        const { jobId } = req.body ?? {};
        const type = String(req.body?.type ?? "mixed").toLowerCase();
        const amount = Number(req.body?.amount ?? 5);

        if (!isValidObjectId(jobId)) {
            return next(customError(400, "A valid job is required."));
        }
        if (!INTERVIEW_TYPES.includes(type as (typeof INTERVIEW_TYPES)[number])) {
            return next(
                customError(400, "Type must be technical, behavioural or mixed."),
            );
        }
        if (
            !Number.isInteger(amount) ||
            amount < MIN_QUESTIONS ||
            amount > MAX_QUESTIONS
        ) {
            return next(
                customError(
                    400,
                    `Choose between ${MIN_QUESTIONS} and ${MAX_QUESTIONS} questions.`,
                ),
            );
        }

        const job = await Job.findOne({ _id: jobId, ...publishedJobFilter })
            .populate("skillsRequired", "name")
            .populate("company", "name");
        if (!job) return next(customError(404, "Job not found."));

        if (!getGeminiApiKey()) {
            return next(
                customError(
                    503,
                    "Interview generation is not configured. Set GEMINI_API_KEY on the backend.",
                ),
            );
        }

        // Two free interviews a month, then paid credits.
        billing = await useInterview(userId);
        if (!billing) {
            return next(
                customError(
                    402,
                    "You have used this month's free mock interviews. Buy an interview pack to continue.",
                ),
            );
        }

        const techstack = ((job.skillsRequired ?? []) as unknown as {
            name?: string;
        }[])
            .map((skill) => clean(skill?.name, 60))
            .filter(Boolean);
        const description = clean(
            convert(String(job.description ?? ""), { wordwrap: false }),
            6000,
        );
        const level = clean(job.experienceLevel || "mid", 20);
        const companyName = clean(
            (job.company as unknown as { name?: string } | null)?.name,
            120,
        );

        const raw = await gemini(`You are preparing a spoken mock job interview.
Job title: ${clean(job.title, 200)}
Experience level: ${level}
Required skills: ${techstack.join(", ") || "not listed"}
Job description: ${description}

Write exactly ${amount} interview questions. Balance them towards ${
            type === "mixed" ? "an even mix of behavioural and technical" : type
        } questions and match the experience level.
The questions will be read aloud by a voice assistant, so use plain sentences without "/", "*", bullet points, numbering or other special characters.
Return only a JSON array of strings, for example: ["Question 1", "Question 2"]`);

        const questions = toStringList(parseModelJson(raw, "array"), amount);
        if (questions.length === 0) {
            await returnInterview(userId, billing);
            billing = null;
            return next(
                customError(502, "Could not generate questions. Please try again."),
            );
        }

        const interview = await InterViewModel.create({
            role: clean(job.title, 200),
            type,
            level,
            techstack,
            companyName,
            questions,
            jobid: job._id,
            userid: userId,
            billing,
        });
        billing = null;

        return res.status(201).json({
            success: true,
            message: "Interview generated",
            data: interview,
        });
    } catch (err) {
        if (billing) await returnInterview(userId, billing).catch(() => undefined);
        next(err);
    }
};

/** GET /interview - the signed-in user's interviews, newest first. */
export const listMyInterviews = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const interviews = await InterViewModel.find({ userid: authUserId(req) })
            .select("-transcript -questions")
            .sort({ createdAt: -1 })
            .limit(50);
        return res.status(200).json({
            success: true,
            message: "Interviews fetched",
            data: interviews,
        });
    } catch (err) {
        next(err);
    }
};

/** GET /interview/:interviewId - one interview, only for its owner. */
export const getInterview = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const { interviewId } = req.params;
        if (!isValidObjectId(interviewId)) {
            return next(customError(404, "Interview not found."));
        }
        const interview = await InterViewModel.findOne({
            _id: interviewId,
            userid: authUserId(req),
        });
        if (!interview) return next(customError(404, "Interview not found."));
        return res.status(200).json({
            success: true,
            message: "Interview fetched",
            data: interview,
        });
    } catch (err) {
        next(err);
    }
};

/** POST /interview/:interviewId/feedback - score the call transcript with Gemini. */
export const createInterviewFeedback = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const { interviewId } = req.params;
        if (!isValidObjectId(interviewId)) {
            return next(customError(404, "Interview not found."));
        }
        const interview = await InterViewModel.findOne({
            _id: interviewId,
            userid: authUserId(req),
        });
        if (!interview) return next(customError(404, "Interview not found."));

        const transcript = (Array.isArray(req.body?.transcript)
            ? req.body.transcript
            : []
        )
            .filter(
                (line: any) =>
                    (line?.role === "user" || line?.role === "assistant") &&
                    clean(line?.content, 4000),
            )
            .slice(0, 400)
            .map((line: any) => ({
                role: line.role as "user" | "assistant",
                content: clean(line.content, 4000),
            }));

        if (!transcript.some((line: { role: string }) => line.role === "user")) {
            return next(
                customError(
                    400,
                    "No answers were recorded. Speak your answers during the call, then try again.",
                ),
            );
        }

        if (!getGeminiApiKey()) {
            return next(
                customError(
                    503,
                    "Interview feedback is not configured. Set GEMINI_API_KEY on the backend.",
                ),
            );
        }

        const formatted = transcript
            .map(
                (line: { role: string; content: string }) =>
                    `${line.role === "user" ? "Candidate" : "Interviewer"}: ${line.content}`,
            )
            .join("\n");

        const raw = await gemini(`You are an experienced interviewer assessing a candidate's mock interview for the role "${interview.role}" (${interview.level} level, ${interview.type} interview).
Be fair but strict: do not reward answers that are missing, vague or off-topic. If the candidate left early, score the questions they did not answer as weak.

Questions that were planned:
${interview.questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}

Transcript:
${formatted}

Score each of these categories from 0 to 100 with one or two sentences of comment: ${FEEDBACK_CATEGORIES.join(", ")}.
Return only JSON in this exact shape:
{"totalScore": number, "categoryScores": [{"name": string, "score": number, "comment": string}], "strengths": [string], "areasForImprovement": [string], "finalAssessment": string}`);

        const parsed = parseModelJson(raw, "object");
        const byName = new Map<string, { score: unknown; comment: unknown }>(
            (Array.isArray(parsed?.categoryScores) ? parsed.categoryScores : []).map(
                (c: any) => [String(c?.name ?? "").toLowerCase(), c],
            ),
        );
        const categoryScores = FEEDBACK_CATEGORIES.map((name) => {
            const found = byName.get(name.toLowerCase());
            return {
                name,
                score: clampScore(found?.score),
                comment: clean(found?.comment, 600),
            };
        });
        const totalScore =
            parsed?.totalScore != null
                ? clampScore(parsed.totalScore)
                : Math.round(
                      categoryScores.reduce((sum, c) => sum + c.score, 0) /
                          categoryScores.length,
                  );

        interview.transcript = transcript as any;
        interview.status = "completed";
        interview.feedback = {
            totalScore,
            categoryScores,
            strengths: toStringList(parsed?.strengths, 8),
            areasForImprovement: toStringList(parsed?.areasForImprovement, 8),
            finalAssessment: clean(parsed?.finalAssessment, 2000),
            createdAt: new Date(),
        } as any;
        await interview.save();

        return res.status(200).json({
            success: true,
            message: "Feedback generated",
            data: interview,
        });
    } catch (err) {
        next(err);
    }
};

/** DELETE /interview/:interviewId */
export const deleteInterview = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const { interviewId } = req.params;
        if (!isValidObjectId(interviewId)) {
            return next(customError(404, "Interview not found."));
        }
        const deleted = await InterViewModel.findOneAndDelete({
            _id: interviewId,
            userid: authUserId(req),
        });
        if (!deleted) return next(customError(404, "Interview not found."));
        return res.status(200).json({
            success: true,
            message: "Interview deleted",
            data: null,
        });
    } catch (err) {
        next(err);
    }
};