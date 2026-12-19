import { Request, Router } from "express";
import { FilterQuery, Types } from "mongoose";
import { IUserDocument } from "../models/model-types/userTypes";
import Payment from "../models/payment.model";
import SubscriptionEvent from "../models/subscriptionEvent.model";
import User from "../models/user.model";
import { currentMonth, describeAccess, findPlan } from "../services/premium";
import {
    cancelSubscription, expireStaleCheckouts, extendSubscription, FEATURES, parseFeatures, REMINDER_DAYS, subscriptionStatus,
} from "../services/subscriptions";
import customError from "../utils/customError";

// Admin tools for Pro plans: overview, subscribers, payments, plan history,
// and cancelling or extending a candidate's pass. Mounted under /admin
// after the admin check, so every route here needs an active admin.
const router = Router();
const pageSize = 20;
const DAY = 24 * 60 * 60 * 1000;

const page = (value: unknown) => Math.min(100000, Math.max(1, Number.parseInt(String(value), 10) || 1));
// "interview-pack" orders are from the earlier pay-per-interview packs (before 30-day plans).
const planName = (product: string) => (product === "interview-pack" ? "Interview pack (old)" : findPlan(product)?.name ?? product);
const adminId = (req: Request) => (req.user as IUserDocument | undefined)?._id;

function pattern(value: unknown) {
    if (typeof value !== "string" || !value.trim()) return undefined;
    return new RegExp(value.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

function readReason(value: unknown) {
    const reason = typeof value === "string" ? value.trim() : "";
    if (reason.length < 3) throw customError(400, "Write a short reason (it is shown to the candidate)");
    return reason.slice(0, 300);
}

/** Start of this month in Bangladesh time, as a UTC date. */
function monthStart(now: Date) {
    const [year, month] = currentMonth(now).split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, 1) - 6 * 60 * 60 * 1000);
}

const anyActive = (now: Date) => ({ $or: FEATURES.map((feature) => ({ [`premium.${feature}Until`]: { $gt: now } })) });
const everSubscribed = { $or: FEATURES.map((feature) => ({ [`premium.${feature}Until`]: { $exists: true } })) };

/** GET /admin/subscriptions/summary - numbers for the top of the page. */
router.get("/summary", async (_req, res) => {
    const now = new Date();
    await expireStaleCheckouts(now);
    const week = new Date(now.getTime() + 7 * DAY);
    const base = { role: "candidate", isDeleted: { $ne: true } };
    const [active, interviews, learning, expiring, expired, revenue, pending] = await Promise.all([
        User.countDocuments({ ...base, ...anyActive(now) }),
        User.countDocuments({ ...base, "premium.interviewsUntil": { $gt: now } }),
        User.countDocuments({ ...base, "premium.learningUntil": { $gt: now } }),
        User.countDocuments({
            ...base,
            $or: FEATURES.map((feature) => ({ [`premium.${feature}Until`]: { $gt: now, $lte: week } })),
        }),
        User.countDocuments({ ...base, ...everSubscribed, $nor: [anyActive(now)] }),
        Payment.aggregate<{ _id: null; total: number; month: number; count: number; monthCount: number }>([
            { $match: { status: "paid" } },
            { $group: {
                _id: null,
                total: { $sum: "$amount" },
                count: { $sum: 1 },
                month: { $sum: { $cond: [{ $gte: ["$paidAt", monthStart(now)] }, "$amount", 0] } },
                monthCount: { $sum: { $cond: [{ $gte: ["$paidAt", monthStart(now)] }, 1, 0] } },
            } },
        ]),
        Payment.countDocuments({ status: "pending", expiresAt: { $gt: now } }),
    ]);
    const money = revenue[0] ?? { total: 0, month: 0, count: 0, monthCount: 0 };
    res.json({
        data: {
            active, interviews, learning, expiring, expired, pendingCheckouts: pending,
            revenue: { total: money.total, thisMonth: money.month, payments: money.count, paymentsThisMonth: money.monthCount },
            reminderDays: REMINDER_DAYS,
        },
    });
});

/** GET /admin/subscriptions?status=active|expiring|expired|all&search= - candidates who have had a plan. */
router.get("/", async (req, res) => {
    const now = new Date();
    const week = new Date(now.getTime() + 7 * DAY);
    const filter: FilterQuery<IUserDocument> = { role: "candidate", isDeleted: { $ne: true } };
    const and: FilterQuery<IUserDocument>[] = [everSubscribed];
    const status = String(req.query.status ?? "active");
    if (status === "active") and.push(anyActive(now));
    if (status === "expiring") and.push({ $or: FEATURES.map((feature) => ({ [`premium.${feature}Until`]: { $gt: now, $lte: week } })) });
    if (status === "expired") and.push({ $nor: [anyActive(now)] });
    const search = pattern(req.query.search);
    if (search) and.push({ $or: [{ name: search }, { email: search }] });
    filter.$and = and;

    const requested = page(req.query.page);
    const total = await User.countDocuments(filter);
    const current = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
    const users = await User.find(filter)
        .select("name email premium interviewMonth interviewsThisMonth practiceMonth practiceThisMonth createdAt")
        .sort({ "premium.interviewsUntil": -1, "premium.learningUntil": -1, _id: -1 })
        .skip((current - 1) * pageSize)
        .limit(pageSize)
        .lean();
    const spent = await Payment.aggregate<{ _id: Types.ObjectId; total: number; last: Date }>([
        { $match: { status: "paid", user: { $in: users.map((user) => user._id) } } },
        { $group: { _id: "$user", total: { $sum: "$amount" }, last: { $max: "$paidAt" } } },
    ]);
    const spentBy = new Map(spent.map((row) => [String(row._id), row]));
    res.json({
        data: users.map((user) => ({
            _id: user._id,
            name: user.name,
            email: user.email,
            status: subscriptionStatus(user.premium, now),
            access: describeAccess({ ...user, role: "candidate" } as Parameters<typeof describeAccess>[0], now),
            totalSpent: spentBy.get(String(user._id))?.total ?? 0,
            lastPaidAt: spentBy.get(String(user._id))?.last ?? null,
        })),
        total,
        page: current,
    });
});

/** GET /admin/subscriptions/payments?status= - every checkout, newest first. */
router.get("/payments", async (req, res) => {
    await expireStaleCheckouts();
    const filter: FilterQuery<Record<string, unknown>> = {};
    const status = String(req.query.status ?? "all");
    if (["paid", "pending", "failed", "cancelled", "expired"].includes(status)) filter.status = status;
    const search = pattern(req.query.search);
    if (search) {
        const people = await User.find({ $or: [{ name: search }, { email: search }] }).select("_id").limit(200).lean();
        filter.$or = [{ tranId: search }, { user: { $in: people.map((person) => person._id) } }];
    }
    const requested = page(req.query.page);
    const total = await Payment.countDocuments(filter);
    const current = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
    const payments = await Payment.find(filter)
        .select("tranId user product amount currency status provider method cardType paidAt createdAt failureReason")
        .populate("user", "name email")
        .sort({ createdAt: -1, _id: -1 })
        .skip((current - 1) * pageSize)
        .limit(pageSize)
        .lean();
    res.json({ data: payments.map((payment) => ({ ...payment, planName: planName(payment.product) })), total, page: current });
});

/** GET /admin/subscriptions/:id - one candidate's plan, payments and history. */
router.get("/:id", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid candidate");
    const user = await User.findOne({ _id: req.params.id, role: "candidate", isDeleted: { $ne: true } })
        .select("name email premium interviewMonth interviewsThisMonth practiceMonth practiceThisMonth createdAt")
        .lean();
    if (!user) throw customError(404, "Candidate not found");
    const [payments, events] = await Promise.all([
        Payment.find({ user: user._id }).select("tranId product amount status method provider paidAt createdAt failureReason")
            .sort({ createdAt: -1 }).limit(50).lean(),
        SubscriptionEvent.find({ user: user._id }).populate("by", "name email").sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    res.json({
        data: {
            _id: user._id,
            name: user.name,
            email: user.email,
            joinedAt: (user as { createdAt?: Date }).createdAt,
            status: subscriptionStatus(user.premium),
            access: describeAccess({ ...user, role: "candidate" } as Parameters<typeof describeAccess>[0]),
            payments: payments.map((payment) => ({ ...payment, planName: planName(payment.product) })),
            events,
        },
    });
});

/** POST /admin/subscriptions/:id/cancel {feature: interviews|learning|all, reason} */
router.post("/:id/cancel", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid candidate");
    const features = parseFeatures(req.body?.feature);
    if (!features) throw customError(400, "Choose which pass to cancel");
    const result = await cancelSubscription(req.io, req.params.id, features, adminId(req), readReason(req.body?.reason));
    res.json({ success: true, message: "Plan cancelled", data: result });
});

/** POST /admin/subscriptions/:id/extend {feature, days 1-90, reason} */
router.post("/:id/extend", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid candidate");
    const features = parseFeatures(req.body?.feature);
    if (!features) throw customError(400, "Choose which pass to extend");
    const days = Number(req.body?.days);
    if (!Number.isInteger(days) || days < 1 || days > 90) throw customError(400, "Days must be a whole number from 1 to 90");
    const result = await extendSubscription(req.io, req.params.id, features, days, adminId(req), readReason(req.body?.reason));
    res.json({ success: true, message: "Plan extended", data: result });
});

export default router;
