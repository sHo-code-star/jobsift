import { NextFunction, Request, Response } from "express";
import User from "../models/user.model";
import customError from "../utils/customError";

// Premium features are sold as 30-day passes, to candidates only.
export type Feature = "interviews" | "learning";
export type PlanId = "interview-pro" | "learning-pro" | "jobsift-pro";

export const PASS_DAYS = 30;

export const PLANS: {
    id: PlanId;
    name: string;
    price: number;
    currency: "BDT";
    features: Feature[];
    summary: string;
    highlights: string[];
    bestValue?: boolean;
}[] = [
    {
        id: "interview-pro",
        name: "Interview Pro",
        price: 149,
        currency: "BDT",
        features: ["interviews"],
        summary: "AI mock interviews for any job, with scored feedback.",
        highlights: ["Voice or typed mock interviews", "Questions built from the real job", "Scores and feedback on every answer", "Up to 30 interviews a month"],
    },
    {
        id: "learning-pro",
        name: "Learning Pro",
        price: 99,
        currency: "BDT",
        features: ["learning"],
        summary: "Career courses and AI practice for any skill.",
        highlights: ["Step-by-step learning paths", "Practice questions with answers", "AI quizzes and flashcards for any skill", "Practise the skills a job says you're missing"],
    },
    {
        id: "jobsift-pro",
        name: "JobSift Pro",
        price: 199,
        currency: "BDT",
        features: ["interviews", "learning"],
        summary: "Everything in Interview Pro and Learning Pro.",
        highlights: ["All of Interview Pro", "All of Learning Pro", "Save ৳49 compared with buying both"],
        bestValue: true,
    },
];

export const findPlan = (id: unknown) => PLANS.find((plan) => plan.id === id);

// Fair use: AI features cost money per use, so each has a monthly cap.
export const INTERVIEWS_PER_MONTH = 30;
export const PRACTICE_SETS_PER_MONTH = 100;

const untilField: Record<Feature, string> = {
    interviews: "premium.interviewsUntil",
    learning: "premium.learningUntil",
};

// Months are counted in Bangladesh time (UTC+6), e.g. "2026-12".
export const currentMonth = (now = new Date()) =>
    new Date(now.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 7);

type AccessUser = {
    role?: string;
    premium?: { interviewsUntil?: Date; learningUntil?: Date };
    interviewMonth?: string;
    interviewsThisMonth?: number;
    practiceMonth?: string;
    practiceThisMonth?: number;
};

const isOpen = (until: Date | undefined, now: Date) => Boolean(until && new Date(until) > now);

export function hasFeature(user: AccessUser | null | undefined, feature: Feature, now = new Date()) {
    if (!user || user.role !== "candidate") return false;
    return isOpen(feature === "interviews" ? user.premium?.interviewsUntil : user.premium?.learningUntil, now);
}

/** What the signed-in candidate can use, for the pricing page and "My plan". */
export function describeAccess(user: AccessUser, now = new Date()) {
    const month = currentMonth(now);
    return {
        interviews: {
            active: hasFeature(user, "interviews", now),
            until: user.premium?.interviewsUntil ?? null,
            usedThisMonth: user.interviewMonth === month ? user.interviewsThisMonth ?? 0 : 0,
            monthlyLimit: INTERVIEWS_PER_MONTH,
        },
        learning: {
            active: hasFeature(user, "learning", now),
            until: user.premium?.learningUntil ?? null,
            practiceUsedThisMonth: user.practiceMonth === month ? user.practiceThisMonth ?? 0 : 0,
            practiceMonthlyLimit: PRACTICE_SETS_PER_MONTH,
        },
    };
}

/**
 * Opens a plan's features for 30 days. Buying again while a pass is still
 * running adds 30 days to it, so nobody loses days they paid for.
 */
export async function grantPlan(userId: unknown, planId: PlanId, now = new Date()) {
    const plan = findPlan(planId);
    if (!plan) throw new Error(`Unknown plan ${planId}`);
    const set: Record<string, unknown> = {};
    for (const feature of plan.features) {
        const field = untilField[feature];
        set[field] = {
            $dateAdd: { startDate: { $max: [`$${field}`, now] }, unit: "day", amount: PASS_DAYS },
        };
    }
    await User.updateOne({ _id: userId }, [{ $set: set }]);
}

/**
 * Counts one use of a paid AI feature against its monthly cap. Each step is a
 * single atomic update, so two requests at the same moment can't both slip
 * past the limit. Returns why it was refused, or "ok".
 */
export async function useFeature(
    userId: unknown,
    kind: "interview" | "practice",
    now = new Date(),
): Promise<"ok" | "no-access" | "limit"> {
    const feature: Feature = kind === "interview" ? "interviews" : "learning";
    const monthField = kind === "interview" ? "interviewMonth" : "practiceMonth";
    const countField = kind === "interview" ? "interviewsThisMonth" : "practiceThisMonth";
    const cap = kind === "interview" ? INTERVIEWS_PER_MONTH : PRACTICE_SETS_PER_MONTH;
    const month = currentMonth(now);
    const access = { [untilField[feature]]: { $gt: now }, role: "candidate" };

    const firstThisMonth = await User.findOneAndUpdate(
        { _id: userId, ...access, [monthField]: { $ne: month } },
        { $set: { [monthField]: month, [countField]: 1 } },
    );
    if (firstThisMonth) return "ok";

    const counted = await User.findOneAndUpdate(
        { _id: userId, ...access, [monthField]: month, [countField]: { $lt: cap } },
        { $inc: { [countField]: 1 } },
    );
    if (counted) return "ok";

    const user = await User.findById(userId).select("role premium").lean();
    return hasFeature(user as AccessUser, feature, now) ? "limit" : "no-access";
}

// Gives a use back when the AI call failed, so nobody is charged for an error.
export async function returnFeatureUse(userId: unknown, kind: "interview" | "practice", now = new Date()) {
    const monthField = kind === "interview" ? "interviewMonth" : "practiceMonth";
    const countField = kind === "interview" ? "interviewsThisMonth" : "practiceThisMonth";
    await User.updateOne(
        { _id: userId, [monthField]: currentMonth(now), [countField]: { $gt: 0 } },
        { $inc: { [countField]: -1 } },
    );
}

const lockedMessage: Record<Feature, string> = {
    interviews: "AI mock interviews are a premium feature. Get Interview Pro or JobSift Pro to use them.",
    learning: "Premium learning is part of Learning Pro or JobSift Pro.",
};

export const featureRefusal = (feature: Feature, result: "no-access" | "limit") =>
    result === "no-access"
        ? customError(402, lockedMessage[feature])
        : customError(
            429,
            feature === "interviews"
                ? `You've reached this month's fair-use limit of ${INTERVIEWS_PER_MONTH} mock interviews. It resets on the 1st.`
                : `You've reached this month's limit of ${PRACTICE_SETS_PER_MONTH} AI practice sets. It resets on the 1st.`,
        );

/** Route guard: the signed-in candidate must have this premium feature. */
export const requireFeature = (feature: Feature) =>
    (req: Request, _res: Response, next: NextFunction) => {
        if (hasFeature(req.user as AccessUser | undefined, feature)) return next();
        next(customError(402, lockedMessage[feature]));
    };
