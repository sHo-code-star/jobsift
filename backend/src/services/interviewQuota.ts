import User from "../models/user.model";
import { paymentMode } from "./sslcommerz";

// Every candidate gets a few free mock interviews each month; after that an
// interview uses one paid credit.
export const FREE_INTERVIEWS_PER_MONTH = 2;

// The interview pack sold through SSLCommerz.
export const INTERVIEW_PACK = {
    product: "interview-pack" as const,
    credits: 5,
    price: 149,
    currency: "BDT",
};

export type InterviewBilling = "free" | "paid";

// Months are counted in Bangladesh time (UTC+6), e.g. "2026-12".
export const currentMonth = (now = new Date()) =>
    new Date(now.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 7);

export async function getInterviewQuota(userId: string) {
    const user = await User.findById(userId).select("interviewCredits freeInterviewMonth freeInterviewsUsed");
    const month = currentMonth();
    const freeUsed =
        user?.freeInterviewMonth === month ? Math.min(user.freeInterviewsUsed ?? 0, FREE_INTERVIEWS_PER_MONTH) : 0;
    return {
        freeLimit: FREE_INTERVIEWS_PER_MONTH,
        freeUsed,
        freeLeft: FREE_INTERVIEWS_PER_MONTH - freeUsed,
        credits: user?.interviewCredits ?? 0,
        pack: { credits: INTERVIEW_PACK.credits, price: INTERVIEW_PACK.price, currency: INTERVIEW_PACK.currency },
        paymentMode: paymentMode(),
    };
}

/**
 * Takes one interview from the allowance: a free one if any are left this
 * month, otherwise a paid credit. Each step is a single atomic update, so two
 * requests at the same moment can't both use the last interview.
 * Returns null when nothing is left.
 */
export async function useInterview(userId: string): Promise<InterviewBilling | null> {
    const month = currentMonth();

    // First interview of a new month: start the month's count at 1.
    const newMonth = await User.findOneAndUpdate(
        { _id: userId, freeInterviewMonth: { $ne: month } },
        { $set: { freeInterviewMonth: month, freeInterviewsUsed: 1 } }
    );
    if (newMonth) return "free";

    const free = await User.findOneAndUpdate(
        { _id: userId, freeInterviewMonth: month, freeInterviewsUsed: { $lt: FREE_INTERVIEWS_PER_MONTH } },
        { $inc: { freeInterviewsUsed: 1 } }
    );
    if (free) return "free";

    const paid = await User.findOneAndUpdate(
        { _id: userId, interviewCredits: { $gt: 0 } },
        { $inc: { interviewCredits: -1 } }
    );
    if (paid) return "paid";

    return null;
}

// Gives an interview back when generating it failed, so nobody pays for an error.
export async function returnInterview(userId: string, billing: InterviewBilling) {
    if (billing === "paid") {
        await User.updateOne({ _id: userId }, { $inc: { interviewCredits: 1 } });
    } else {
        await User.updateOne(
            { _id: userId, freeInterviewMonth: currentMonth(), freeInterviewsUsed: { $gt: 0 } },
            { $inc: { freeInterviewsUsed: -1 } }
        );
    }
}
