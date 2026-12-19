import { Server } from "socket.io";
import Payment from "../models/payment.model";
import SubscriptionEvent from "../models/subscriptionEvent.model";
import User from "../models/user.model";
import sendEmail from "../libs/sendEmail";
import customError from "../utils/customError";
import { brandedEmail } from "./accountEmails";
import { notifyUser } from "./notify";
import { Feature } from "./premium";

export const FEATURES: Feature[] = ["interviews", "learning"];
export const featureNames: Record<Feature, string> = { interviews: "Interview Pro", learning: "Learning Pro" };
// Candidates are reminded this many days before a pass ends.
export const REMINDER_DAYS = 3;

const untilPath = (feature: Feature) => `premium.${feature}Until`;
const remindedPath = (feature: Feature) => `premium.${feature}Reminded`;
const endNoticedPath = (feature: Feature) => `premium.${feature}EndNoticed`;
const DAY = 24 * 60 * 60 * 1000;

type PremiumFields = Partial<Record<`${Feature}Until` | `${Feature}Reminded` | `${Feature}EndNoticed`, Date>>;
type Candidate = { _id: { toString(): string }; name?: string; email?: string; premium?: PremiumFields };

const featureList = (features: Feature[]) => features.map((feature) => featureNames[feature]).join(" and ");
const longDate = (date: Date) =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });

/** Checkouts nobody approved within their 10 minutes are marked "expired" (timed out). */
export async function expireStaleCheckouts(now = new Date()) {
    const result = await Payment.updateMany(
        { status: "pending", expiresAt: { $lte: now } },
        { $set: { status: "expired", failureReason: "Not approved within 10 minutes" } },
    );
    return result.modifiedCount;
}

/** "interviews", "learning" or "all" from a request, as a list of features. */
export function parseFeatures(value: unknown): Feature[] | null {
    if (value === "all") return [...FEATURES];
    return FEATURES.includes(value as Feature) ? [value as Feature] : null;
}

/** Active, ending soon (within 7 days) or expired, for the admin list. */
export function subscriptionStatus(premium: PremiumFields | undefined, now = new Date()) {
    const ends = FEATURES.map((feature) => premium?.[`${feature}Until`]).filter(Boolean).map((date) => new Date(date!));
    if (!ends.length) return "none" as const;
    const active = ends.filter((date) => date > now);
    if (!active.length) return "expired" as const;
    return Math.min(...active.map((date) => date.getTime())) - now.getTime() <= 7 * DAY ? ("expiring" as const) : ("active" as const);
}

function mail(to: string | undefined, subject: string, html: string) {
    if (!to) return;
    void sendEmail({ to, subject, html }).catch((error) => console.error("[subscriptions] e-mail failed", error));
}

/** Records a purchase in the plan history (called once a payment is confirmed). */
export async function recordPurchase(userId: unknown, plan: { name: string; features: Feature[] }, tranId: string, amount: number) {
    const user = await User.findById(userId).select("premium").lean<Candidate>();
    const ends = plan.features.map((feature) => user?.premium?.[`${feature}Until`]).filter(Boolean) as Date[];
    await SubscriptionEvent.create({
        user: userId,
        action: "purchased",
        features: plan.features,
        plan: plan.name,
        tranId,
        amount,
        until: ends.length ? new Date(Math.max(...ends.map((date) => new Date(date).getTime()))) : undefined,
    });
}

/**
 * An admin ends a candidate's pass now. The candidate keeps their payment
 * history and can buy again; they are told in the app and by e-mail.
 */
export async function cancelSubscription(io: Server | undefined, userId: string, features: Feature[], adminId: unknown, reason: string, now = new Date()) {
    const user = await User.findOne({ _id: userId, role: "candidate", isDeleted: { $ne: true } }).select("name email premium").lean<Candidate>();
    if (!user) throw customError(404, "Candidate not found");
    const active = features.filter((feature) => {
        const until = user.premium?.[`${feature}Until`];
        return until && new Date(until) > now;
    });
    if (!active.length) throw customError(409, "There is no active pass to cancel");

    const set: Record<string, Date> = {};
    for (const feature of active) {
        set[untilPath(feature)] = now;
        set[endNoticedPath(feature)] = now; // So the automatic "plan ended" e-mail isn't sent as well.
    }
    await User.updateOne({ _id: userId }, { $set: set });
    await SubscriptionEvent.create({ user: userId, action: "cancelled", features: active, until: now, reason, by: adminId });

    const names = featureList(active);
    await notifyUser(io, {
        recipient: userId,
        type: "system",
        message: `Your ${names} plan was cancelled by JobSift. Reason: ${reason}`,
        link: "/pricing",
    });
    mail(user.email, `Your ${names} plan was cancelled`, brandedEmail({
        heading: `Your ${names} plan was cancelled`,
        paragraphs: [
            `Hi${user.name ? ` ${user.name}` : ""}, a JobSift admin has cancelled your ${names} plan, so its features are closed from today.`,
            `Reason: ${reason}`,
            "If you think this is a mistake, reply to this e-mail and we will look into it.",
        ],
        button: { label: "See plans", path: "/pricing" },
    }));
    return { cancelled: active };
}

/** An admin adds days to a candidate's pass (it also re-opens an expired one). */
export async function extendSubscription(io: Server | undefined, userId: string, features: Feature[], days: number, adminId: unknown, reason: string, now = new Date()) {
    const user = await User.findOne({ _id: userId, role: "candidate", isDeleted: { $ne: true } }).select("name email").lean<Candidate>();
    if (!user) throw customError(404, "Candidate not found");
    const set: Record<string, unknown> = {};
    for (const feature of features) {
        set[untilPath(feature)] = { $dateAdd: { startDate: { $max: [`$${untilPath(feature)}`, now] }, unit: "day", amount: days } };
    }
    await User.updateOne({ _id: userId }, [{ $set: set }]);
    const updated = await User.findById(userId).select("premium").lean<Candidate>();
    const until = new Date(Math.max(...features.map((feature) => new Date(updated?.premium?.[`${feature}Until`] ?? now).getTime())));
    await SubscriptionEvent.create({ user: userId, action: "extended", features, days, until, reason, by: adminId });

    const names = featureList(features);
    await notifyUser(io, {
        recipient: userId,
        type: "system",
        message: `JobSift added ${days} day${days === 1 ? "" : "s"} to your ${names} plan. It is active until ${longDate(until)}.`,
        link: "/pricing",
    });
    return { until };
}

/**
 * The automatic part, run every hour. Passes end on their own because access
 * is checked against the end date; this sends each candidate one reminder
 * 3 days before the end and one "plan ended" message, and logs both.
 */
export async function runSubscriptionCheck(io: Server | undefined, now = new Date()) {
    await expireStaleCheckouts(now);
    const soon = new Date(now.getTime() + REMINDER_DAYS * DAY);
    const recent = new Date(now.getTime() - 7 * DAY); // Older endings were handled (or are too old to mention).
    const people = new Map<string, { user: Candidate; ending: Feature[]; ended: Feature[] }>();
    const entry = (user: Candidate) => {
        const key = String(user._id);
        if (!people.has(key)) people.set(key, { user, ending: [], ended: [] });
        return people.get(key)!;
    };

    for (const feature of FEATURES) {
        const until = `$${untilPath(feature)}`;
        const [ending, ended] = await Promise.all([
            User.find({
                role: "candidate",
                isDeleted: { $ne: true },
                [untilPath(feature)]: { $gt: now, $lte: soon },
                $expr: { $ne: [`$${remindedPath(feature)}`, until] },
            }).select("name email premium").limit(500).lean<Candidate[]>(),
            User.find({
                role: "candidate",
                isDeleted: { $ne: true },
                [untilPath(feature)]: { $gt: recent, $lte: now },
                $expr: { $ne: [`$${endNoticedPath(feature)}`, until] },
            }).select("name email premium").limit(500).lean<Candidate[]>(),
        ]);
        // Each notice is claimed with the exact end date, so a pass that was
        // extended in the meantime (or a second server) never sends it twice.
        for (const user of ending) {
            const date = user.premium?.[`${feature}Until`];
            const claimed = await User.updateOne({ _id: user._id, [untilPath(feature)]: date }, { $set: { [remindedPath(feature)]: date } });
            if (claimed.modifiedCount) entry(user).ending.push(feature);
        }
        for (const user of ended) {
            const date = user.premium?.[`${feature}Until`];
            const claimed = await User.updateOne({ _id: user._id, [untilPath(feature)]: date }, { $set: { [endNoticedPath(feature)]: date } });
            if (claimed.modifiedCount) entry(user).ended.push(feature);
        }
    }

    let reminders = 0;
    let endings = 0;
    for (const { user, ending, ended } of people.values()) {
        const hi = `Hi${user.name ? ` ${user.name}` : ""}`;
        if (ending.length) {
            reminders += 1;
            const until = new Date(user.premium![`${ending[0]}Until`]!);
            const names = featureList(ending);
            await SubscriptionEvent.create({ user: user._id, action: "ending-soon", features: ending, until });
            await notifyUser(io, {
                recipient: user._id,
                type: "system",
                message: `Your ${names} plan ends on ${longDate(until)}. Renew to keep using it.`,
                link: "/pricing",
            });
            mail(user.email, `Your ${names} plan ends on ${longDate(until)}`, brandedEmail({
                heading: `Your ${names} plan ends soon`,
                paragraphs: [
                    `${hi}, your ${names} plan ends on ${longDate(until)}.`,
                    "Plans don't renew by themselves. Buy again before then to add another 30 days on top.",
                ],
                button: { label: "Renew my plan", path: "/pricing" },
            }));
        }
        if (ended.length) {
            endings += 1;
            const names = featureList(ended);
            await SubscriptionEvent.create({ user: user._id, action: "expired", features: ended, until: user.premium![`${ended[0]}Until`] });
            await notifyUser(io, {
                recipient: user._id,
                type: "system",
                message: `Your ${names} plan has ended. Renew any time to pick up where you left off.`,
                link: "/pricing",
            });
            mail(user.email, `Your ${names} plan has ended`, brandedEmail({
                heading: `Your ${names} plan has ended`,
                paragraphs: [
                    `${hi}, your 30-day ${names} plan has ended, so its features are paused.`,
                    "Your interview history and progress are kept. Renew any time to continue.",
                ],
                button: { label: "Renew my plan", path: "/pricing" },
            }));
        }
    }
    return { reminders, endings };
}
