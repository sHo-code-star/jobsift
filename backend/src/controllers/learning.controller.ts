import { NextFunction, Request, Response } from "express";
import gemini, { getGeminiApiKey } from "../config/gemini";
import { COURSES, findCourse } from "../data/courses";
import redis from "../libs/redis";
import { featureRefusal, returnFeatureUse, useFeature } from "../services/premium";
import customError from "../utils/customError";

const userId = (req: Request) => String((req.user as { _id?: unknown } | undefined)?._id ?? "");

/** GET /learning/courses - the premium learning paths, without lesson text (public). */
export const listCourses = (_req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "Learning paths",
        data: COURSES.map(({ lessons, ...course }) => ({
            ...course,
            minutes: lessons.reduce((sum, lesson) => sum + lesson.minutes, 0),
            practiceQuestions: lessons.reduce((sum, lesson) => sum + lesson.practice.length, 0),
            lessons: lessons.map(({ slug, title, minutes }) => ({ slug, title, minutes })),
        })),
    });
};

/** GET /learning/courses/:slug - a full learning path (Learning Pro or JobSift Pro). */
export const getCourse = (req: Request, res: Response, next: NextFunction) => {
    const course = findCourse(String(req.params.slug ?? ""));
    if (!course) return next(customError(404, "Course not found."));
    res.status(200).json({ success: true, message: "Learning path", data: course });
};

// ---------- AI practice: quizzes and flashcards for any skill ----------

const LEVELS = ["beginner", "intermediate", "advanced"] as const;
const KINDS = ["quiz", "flashcards"] as const;
const QUIZ_SIZE = 6;
const CARD_COUNT = 8;
const CACHE_SECONDS = 24 * 60 * 60;

const clean = (value: unknown, max: number) =>
    String(value ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function parseJson(raw: string) {
    const text = raw.replace(/```(?:json)?/gi, "").trim();
    try {
        return JSON.parse(text);
    } catch {
        const match = text.match(/\[[\s\S]*\]/);
        if (!match) throw new Error("The AI did not return JSON");
        return JSON.parse(match[0]);
    }
}

type QuizItem = { question: string; options: string[]; answer: number; explanation: string };
type Card = { front: string; back: string };

function readQuiz(value: unknown): QuizItem[] {
    return (Array.isArray(value) ? value : [])
        .map((item) => ({
            question: clean(item?.question, 300),
            options: (Array.isArray(item?.options) ? item.options : []).map((option: unknown) => clean(option, 160)).slice(0, 4),
            answer: Number(item?.answer),
            explanation: clean(item?.explanation, 400),
        }))
        .filter((item) => item.question && item.options.length === 4 && item.options.every(Boolean) && Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 4)
        .slice(0, QUIZ_SIZE);
}

function readCards(value: unknown): Card[] {
    return (Array.isArray(value) ? value : [])
        .map((item) => ({ front: clean(item?.front, 200), back: clean(item?.back, 400) }))
        .filter((card) => card.front && card.back)
        .slice(0, CARD_COUNT);
}

/** POST /learning/practice - AI quiz or flashcards for a skill (fair use: 100 sets a month). */
export const createPractice = async (req: Request, res: Response, next: NextFunction) => {
    const id = userId(req);
    let counted = false;
    try {
        const skill = clean(req.body?.skill, 60);
        const kind = String(req.body?.kind ?? "quiz") as (typeof KINDS)[number];
        const level = String(req.body?.level ?? "beginner") as (typeof LEVELS)[number];
        if (skill.length < 2) return next(customError(400, "Enter a skill to practise, for example React or Excel."));
        if (!KINDS.includes(kind)) return next(customError(400, "Choose a quiz or flashcards."));
        if (!LEVELS.includes(level)) return next(customError(400, "Choose beginner, intermediate or advanced."));

        const access = await useFeature(id, "practice");
        if (access !== "ok") return next(featureRefusal("learning", access));
        counted = true;

        // The same skill, kind and level is shared from a one-day cache, which keeps AI costs down.
        const cacheKey = `practice:${kind}:${level}:${skill.toLowerCase()}`;
        const cached = await redis.get(cacheKey).catch(() => null);
        if (cached) {
            return res.status(200).json({ success: true, message: "Practice ready", data: { skill, kind, level, items: JSON.parse(cached) } });
        }

        if (!getGeminiApiKey()) {
            await returnFeatureUse(id, "practice");
            counted = false;
            return next(customError(503, "AI practice is not configured on the server."));
        }

        const raw = await gemini(
            kind === "quiz"
                ? `Write a ${level} practice quiz about "${skill}" for a job seeker preparing for interviews.
Write exactly ${QUIZ_SIZE} multiple-choice questions. Each has 4 options and exactly one correct answer.
Keep questions practical and job-related. Do not ask trick questions.
Return only a JSON array: [{"question":"...","options":["A","B","C","D"],"answer":0,"explanation":"why the answer is right"}]
"answer" is the index (0 to 3) of the correct option.`
                : `Write ${CARD_COUNT} ${level} study flashcards about "${skill}" for a job seeker preparing for interviews.
Each card has a short question or term on the front and a clear answer of one to three sentences on the back.
Return only a JSON array: [{"front":"...","back":"..."}]`,
        );
        const items = kind === "quiz" ? readQuiz(parseJson(raw)) : readCards(parseJson(raw));
        if (items.length < (kind === "quiz" ? 3 : 4)) {
            await returnFeatureUse(id, "practice");
            counted = false;
            return next(customError(502, "Could not prepare the practice set. Please try again."));
        }
        await redis.set(cacheKey, JSON.stringify(items), "EX", CACHE_SECONDS).catch(() => undefined);
        counted = false;
        res.status(200).json({ success: true, message: "Practice ready", data: { skill, kind, level, items } });
    } catch (error) {
        if (counted) await returnFeatureUse(id, "practice").catch(() => undefined);
        next(error);
    }
};
