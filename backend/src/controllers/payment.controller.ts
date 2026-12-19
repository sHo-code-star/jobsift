import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import sendEmail from "../libs/sendEmail";
import Payment from "../models/payment.model";
import User from "../models/user.model";
import { brandedEmail } from "../services/accountEmails";
import { notifyUser } from "../services/notify";
import { describeAccess, findPlan, grantPlan, PASS_DAYS, PlanId, PLANS } from "../services/premium";
import { recordPurchase } from "../services/subscriptions";
import { paymentMode, startCheckout as startSslcommerzCheckout, validatePayment } from "../services/sslcommerz";
import customError from "../utils/customError";

type SignedInUser = { _id?: unknown; role?: string; name?: string; email?: string; phone?: string };
const signedInUser = (req: Request) => (req.user ?? {}) as SignedInUser;

const frontendUrl = () =>
    (process.env.FRONTEND_URL || "https://jobsift.revexstudio.tech").trim().replace(/\/+$/, "");

// JobSift Pay timings and limits.
const CHECKOUT_MINUTES = 10;
const CODE_MINUTES = 5;
const RESEND_SECONDS = 60;
const MAX_CODE_SENDS = 5;
const MAX_WRONG_CODES = 3;

const planOf = (product: string) => findPlan(product === "interview-pack" ? "interview-pro" : product);

// "rahim.candidate@jobsift.demo" -> "ra***@jobsift.demo"
const maskEmail = (email = "") => {
    const [name, domain] = email.split("@");
    if (!domain) return "your e-mail";
    return `${name.slice(0, 2)}${"*".repeat(Math.max(3, name.length - 2))}@${domain}`;
};

const codeHash = (tranId: string, code: string) =>
    crypto.createHash("sha256").update(`${tranId}:${code}`).digest("hex");

const sameHash = (a: string, b: string) =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

type PaymentDoc = InstanceType<typeof Payment>;

// A pending checkout whose time ran out is marked expired the first time anyone looks.
async function refreshStatus(payment: PaymentDoc, now = new Date()) {
    if (payment.status === "pending" && payment.expiresAt && payment.expiresAt <= now) {
        await Payment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "expired" } });
        payment.status = "expired";
    }
    return payment.status;
}

// Tells the customer's open checkout page (on the laptop) that the order changed.
function announce(req: Request, payment: PaymentDoc) {
    req.io?.to(String(payment.user)).emit("payment_update", { tranId: payment.tranId, status: payment.status });
}

async function receiptFor(payment: PaymentDoc) {
    const plan = planOf(payment.product);
    const user = await User.findById(payment.user).select("email premium").lean();
    const until = plan?.features.includes("interviews") ? user?.premium?.interviewsUntil : user?.premium?.learningUntil;
    return {
        tranId: payment.tranId,
        plan: plan?.name ?? payment.product,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method ?? (payment.provider === "sslcommerz" ? payment.cardType || "SSLCommerz" : "JobSift Pay"),
        paidAt: payment.paidAt,
        validUntil: until ?? null,
        email: maskEmail(user?.email),
    };
}

/** Opens the plan once; only the call that moves the order to "paid" grants access. */
async function completePayment(req: Request | null, paymentId: unknown, set: Record<string, unknown>) {
    const paid = await Payment.findOneAndUpdate(
        { _id: paymentId, status: { $ne: "paid" } },
        { $set: { status: "paid", paidAt: new Date(), ...set }, $unset: { otpHash: 1, failureReason: 1 } },
        { new: true },
    );
    if (!paid) return null;
    const plan = planOf(paid.product);
    if (plan) {
        await grantPlan(paid.user, plan.id);
        await recordPurchase(paid.user, plan, paid.tranId, paid.amount).catch((error) => console.error("[payments] history", error));
        if (req) {
            announce(req, paid);
            await notifyUser(req.io, {
                recipient: paid.user,
                type: "system",
                message: `Payment received: ${plan.name} is active for ${PASS_DAYS} days.`,
                link: "/pricing",
            });
        }
    }
    return paid;
}

// ---------- Plans and access ----------

/** GET /premium/plans - the plans and prices (public). */
export const getPlans = (_req: Request, res: Response) => {
    res.status(200).json({ success: true, message: "Plans", data: { plans: PLANS, passDays: PASS_DAYS, paymentMode: paymentMode() } });
};

/** GET /premium/me - what the signed-in candidate has unlocked. */
export const getMyPremium = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findById(signedInUser(req)._id)
            .select("role premium interviewMonth interviewsThisMonth practiceMonth practiceThisMonth")
            .lean();
        if (!user) return next(customError(404, "Account not found"));
        res.status(200).json({
            success: true,
            message: "Your plan",
            data: { role: user.role, access: describeAccess(user as Parameters<typeof describeAccess>[0]), paymentMode: paymentMode() },
        });
    } catch (error) {
        next(error);
    }
};

// ---------- Checkout (signed in, on the laptop) ----------

/** POST /payment/checkout - start buying a plan. */
export const startCheckout = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = signedInUser(req);
        if (user.role !== "candidate") return next(customError(403, "Premium plans are for candidates."));
        const plan = findPlan(req.body?.plan);
        if (!plan) return next(customError(400, "Choose a plan."));
        const mode = paymentMode();
        if (mode === "off") return next(customError(503, "Online payment is not available right now. Please try again later."));

        const tranId = `JS-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const base = { user: user._id, tranId, product: plan.id, amount: plan.price, currency: plan.currency };

        if (mode === "sslcommerz") {
            const payment = await Payment.create({ ...base, provider: "sslcommerz" });
            try {
                const url = await startSslcommerzCheckout({
                    tranId,
                    amount: plan.price,
                    currency: plan.currency,
                    productName: `${plan.name} (${PASS_DAYS} days)`,
                    customer: { name: user.name ?? "", email: user.email ?? "", phone: user.phone },
                });
                return res.status(201).json({ success: true, message: "Payment started", data: { url, tranId, mode } });
            } catch (error) {
                payment.status = "failed";
                payment.failureReason = error instanceof Error ? error.message.slice(0, 300) : "Gateway error";
                await payment.save();
                return next(customError(502, "Could not reach the payment gateway. Please try again."));
            }
        }

        // JobSift Pay: a secret link for the QR code, plus a short code to type instead.
        let created: PaymentDoc | null = null;
        for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
            const digits = String(crypto.randomInt(0, 100_000_000)).padStart(8, "0");
            try {
                created = await Payment.create({
                    ...base,
                    provider: "jobsift-pay",
                    payToken: crypto.randomBytes(24).toString("base64url"),
                    shortCode: `${digits.slice(0, 4)}-${digits.slice(4)}`,
                    expiresAt: new Date(Date.now() + CHECKOUT_MINUTES * 60 * 1000),
                });
            } catch (error) {
                if ((error as { code?: number }).code !== 11000) throw error;
            }
        }
        if (!created) return next(customError(503, "Could not start the checkout. Please try again."));
        res.status(201).json({
            success: true,
            message: "Checkout started",
            data: { tranId, mode, url: `${frontendUrl()}/checkout?tran=${encodeURIComponent(tranId)}` },
        });
    } catch (error) {
        next(error);
    }
};

async function ownOrder(req: Request, withToken = false) {
    const tranId = String(req.params.tranId ?? "").slice(0, 80);
    const query = Payment.findOne({ tranId });
    const payment = await (withToken ? query.select("+payToken") : query);
    if (!payment || String(payment.user) !== String(signedInUser(req)._id)) return null;
    return payment;
}

/** GET /payment/order/:tranId - the checkout page's view of an order (polled while waiting). */
export const getOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await ownOrder(req, true);
        if (!payment) return next(customError(404, "Order not found."));
        const status = await refreshStatus(payment);
        const plan = planOf(payment.product);
        res.status(200).json({
            success: true,
            message: "Order",
            data: {
                tranId: payment.tranId,
                status,
                provider: payment.provider,
                plan: plan ? { id: plan.id, name: plan.name, features: plan.features } : null,
                amount: payment.amount,
                currency: payment.currency,
                expiresAt: payment.expiresAt,
                shortCode: status === "pending" ? payment.shortCode : undefined,
                payUrl: status === "pending" && payment.payToken ? `${frontendUrl()}/pay/${payment.payToken}` : undefined,
                failureReason: payment.failureReason,
                receipt: status === "paid" ? await receiptFor(payment) : undefined,
            },
        });
    } catch (error) {
        next(error);
    }
};

/** POST /payment/order/:tranId/cancel - leave the checkout without paying. */
export const cancelOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await ownOrder(req);
        if (!payment) return next(customError(404, "Order not found."));
        const updated = await Payment.findOneAndUpdate({ _id: payment._id, status: "pending" }, { $set: { status: "cancelled" } }, { new: true });
        if (updated) announce(req, updated);
        res.status(200).json({ success: true, message: "Order cancelled", data: { status: updated?.status ?? payment.status } });
    } catch (error) {
        next(error);
    }
};

/** GET /payment/my - the signed-in user's purchases, newest first. */
export const listMyPayments = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payments = await Payment.find({ user: signedInUser(req)._id, status: { $in: ["paid", "failed", "cancelled"] } })
            .select("tranId product provider amount currency status method cardType paidAt createdAt")
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        res.status(200).json({
            success: true,
            message: "Payments",
            data: payments.map((payment) => ({ ...payment, planName: planOf(payment.product)?.name ?? payment.product })),
        });
    } catch (error) {
        next(error);
    }
};

// ---------- JobSift Pay approval (on the phone, no login: the secret link is the key) ----------

async function orderByToken(req: Request, res: Response, next: NextFunction) {
    const token = String(req.params.token ?? "");
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
        next(customError(404, "This payment link is not valid."));
        return null;
    }
    const payment = await Payment.findOne({ payToken: token, provider: "jobsift-pay" }).select("+payToken +otpHash");
    if (!payment) {
        next(customError(404, "This payment link is not valid."));
        return null;
    }
    await refreshStatus(payment);
    return payment;
}

function payView(payment: PaymentDoc, email?: string) {
    const plan = planOf(payment.product);
    return {
        merchant: "JobSift",
        item: plan ? `${plan.name} · ${PASS_DAYS} days` : payment.product,
        amount: payment.amount,
        currency: payment.currency,
        tranId: payment.tranId,
        status: payment.status,
        expiresAt: payment.expiresAt,
        email: maskEmail(email),
        codeSent: Boolean(payment.otpHash && payment.otpExpiresAt && payment.otpExpiresAt > new Date()),
        wrongTriesLeft: MAX_WRONG_CODES - (payment.otpAttempts ?? 0),
    };
}

const userEmail = async (payment: PaymentDoc) =>
    (await User.findById(payment.user).select("email name").lean()) as { email?: string; name?: string } | null;

/** POST /jobsift-pay/lookup - find an order by the short code shown on the checkout page. */
export const lookupPayCode = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const digits = String(req.body?.code ?? "").replace(/\D/g, "");
        if (digits.length !== 8) return next(customError(400, "Enter the 8-digit code from the checkout page."));
        const payment = await Payment.findOne({ shortCode: `${digits.slice(0, 4)}-${digits.slice(4)}`, provider: "jobsift-pay" }).select("+payToken");
        if (!payment || (await refreshStatus(payment)) !== "pending") {
            return next(customError(404, "No open payment has that code. Check the number on the checkout page."));
        }
        res.status(200).json({ success: true, message: "Payment found", data: { token: payment.payToken } });
    } catch (error) {
        next(error);
    }
};

/** GET /jobsift-pay/:token - what the phone shows before approving. */
export const getPayRequest = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await orderByToken(req, res, next);
        if (!payment) return;
        const user = await userEmail(payment);
        res.status(200).json({ success: true, message: "Payment request", data: payView(payment, user?.email) });
    } catch (error) {
        next(error);
    }
};

/** POST /jobsift-pay/:token/send-code - e-mail a one-time approval code to the account holder. */
export const sendPayCode = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await orderByToken(req, res, next);
        if (!payment) return;
        if (payment.status !== "pending") return next(customError(409, `This payment is already ${payment.status}.`));
        const now = Date.now();
        if (payment.otpSentAt && now - payment.otpSentAt.getTime() < RESEND_SECONDS * 1000) {
            const wait = Math.ceil((RESEND_SECONDS * 1000 - (now - payment.otpSentAt.getTime())) / 1000);
            return next(customError(429, `Please wait ${wait} seconds before asking for a new code.`));
        }
        if ((payment.otpSends ?? 0) >= MAX_CODE_SENDS) {
            return next(customError(429, "Too many codes for this payment. Start a new checkout."));
        }

        const user = await userEmail(payment);
        if (!user?.email) return next(customError(409, "This account has no e-mail address."));
        const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
        const plan = planOf(payment.product);

        // Claim the send first, so two taps can't send two codes.
        const claimed = await Payment.findOneAndUpdate(
            {
                _id: payment._id,
                status: "pending",
                $or: [{ otpSentAt: { $exists: false } }, { otpSentAt: { $lte: new Date(now - RESEND_SECONDS * 1000) } }],
            },
            {
                $set: { otpHash: codeHash(payment.tranId, code), otpExpiresAt: new Date(now + CODE_MINUTES * 60 * 1000), otpSentAt: new Date(now), otpAttempts: 0 },
                $inc: { otpSends: 1 },
            },
        );
        if (!claimed) return next(customError(429, "A code was just sent. Please check your e-mail."));

        await sendEmail({
            to: user.email,
            subject: `${code} is your JobSift Pay code`,
            html: brandedEmail({
                heading: "Approve your JobSift payment",
                paragraphs: [
                    `Your approval code is ${code}.`,
                    `Enter it on your phone to pay ৳${payment.amount} for ${plan?.name ?? "your plan"} (order ${payment.tranId}).`,
                    `The code expires in ${CODE_MINUTES} minutes. JobSift Pay is in test mode, so no real money is charged.`,
                    "If you didn't start this payment, ignore this e-mail.",
                ],
            }),
        });
        res.status(200).json({ success: true, message: "Code sent", data: { sentTo: maskEmail(user.email), resendIn: RESEND_SECONDS, expiresIn: CODE_MINUTES * 60 } });
    } catch (error) {
        next(error);
    }
};

/** POST /jobsift-pay/:token/approve - check the code and complete the payment. */
export const approvePay = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await orderByToken(req, res, next);
        if (!payment) return;
        if (payment.status === "paid") {
            return res.status(200).json({ success: true, message: "Already paid", data: { status: "paid", receipt: await receiptFor(payment) } });
        }
        if (payment.status !== "pending") return next(customError(409, `This payment is ${payment.status}. Start a new checkout.`));
        if (!payment.otpHash || !payment.otpExpiresAt) return next(customError(400, "Ask for an approval code first."));
        if (payment.otpExpiresAt <= new Date()) return next(customError(400, "This code has expired. Ask for a new one."));

        const code = String(req.body?.code ?? "").replace(/\D/g, "");
        if (code.length !== 6 || !sameHash(codeHash(payment.tranId, code), payment.otpHash)) {
            const wrong = await Payment.findOneAndUpdate(
                { _id: payment._id, status: "pending" },
                { $inc: { otpAttempts: 1 } },
                { new: true },
            );
            const left = MAX_WRONG_CODES - (wrong?.otpAttempts ?? MAX_WRONG_CODES);
            if (wrong && left <= 0) {
                const failed = await Payment.findOneAndUpdate(
                    { _id: payment._id, status: "pending" },
                    { $set: { status: "failed", failureReason: "Too many wrong approval codes" }, $unset: { otpHash: 1 } },
                    { new: true },
                );
                if (failed) announce(req, failed);
                return next(customError(400, "Too many wrong codes. This payment was stopped; start a new checkout."));
            }
            return next(customError(400, `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.`));
        }

        const paid = await completePayment(req, payment._id, { method: "JobSift Pay (QR)" });
        const final = paid ?? (await Payment.findById(payment._id));
        res.status(200).json({ success: true, message: "Payment approved", data: { status: "paid", receipt: final ? await receiptFor(final) : null } });
    } catch (error) {
        next(error);
    }
};

/** POST /jobsift-pay/:token/cancel - decline the payment on the phone. */
export const cancelPay = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payment = await orderByToken(req, res, next);
        if (!payment) return;
        const updated = await Payment.findOneAndUpdate(
            { _id: payment._id, status: "pending" },
            { $set: { status: "cancelled" }, $unset: { otpHash: 1 } },
            { new: true },
        );
        if (updated) announce(req, updated);
        res.status(200).json({ success: true, message: "Payment cancelled", data: { status: updated?.status ?? payment.status } });
    } catch (error) {
        next(error);
    }
};

// ---------- SSLCommerz (used when its store details are set) ----------

const resultPage = (result: "success" | "failed" | "cancelled") => `${frontendUrl()}/pricing?payment=${result}`;

/**
 * Confirms a payment with SSLCommerz and opens the plan. Safe to run more
 * than once (the customer's return and SSLCommerz's IPN may both arrive).
 */
async function settleSslcommerz(tranId: string, valId: string): Promise<"success" | "failed"> {
    const payment = await Payment.findOne({ tranId, provider: "sslcommerz" });
    if (!payment) return "failed";
    if (payment.status === "paid") return "success";

    const check = await validatePayment(valId);
    const matches =
        check.valid &&
        check.tranId === payment.tranId &&
        check.currency === payment.currency &&
        Math.abs(Number(check.amount) - payment.amount) < 0.01;

    if (!matches) {
        await Payment.updateOne(
            { _id: payment._id, status: "pending" },
            { $set: { status: "failed", failureReason: "Payment could not be validated" } },
        );
        return "failed";
    }
    await completePayment(null, payment._id, {
        valId: check.valId,
        bankTranId: check.bankTranId,
        cardType: check.cardType,
        method: check.cardType || "SSLCommerz",
    });
    return "success";
}

const field = (req: Request, name: string) => String((req.body ?? {})[name] ?? "").trim().slice(0, 120);

/** POST /payment/sslcommerz/success - the customer comes back after paying. */
export const sslcommerzSuccess = async (req: Request, res: Response) => {
    try {
        res.redirect(303, resultPage(await settleSslcommerz(field(req, "tran_id"), field(req, "val_id"))));
    } catch (error) {
        console.error("[payment] success callback failed", error);
        res.redirect(303, resultPage("failed"));
    }
};

/** POST /payment/sslcommerz/fail and /cancel - the payment did not go through. */
export const sslcommerzNotPaid = (outcome: "failed" | "cancelled") =>
    async (req: Request, res: Response) => {
        try {
            await Payment.updateOne({ tranId: field(req, "tran_id"), status: "pending" }, { $set: { status: outcome } });
        } catch (error) {
            console.error("[payment] fail/cancel callback failed", error);
        }
        res.redirect(303, resultPage(outcome));
    };

/** POST /payment/sslcommerz/ipn - SSLCommerz's server-to-server confirmation. */
export const sslcommerzIpn = async (req: Request, res: Response) => {
    try {
        const status = field(req, "status");
        if (status === "VALID" || status === "VALIDATED") {
            const result = await settleSslcommerz(field(req, "tran_id"), field(req, "val_id"));
            return res.status(200).json({ success: true, result });
        }
        await Payment.updateOne(
            { tranId: field(req, "tran_id"), status: "pending" },
            { $set: { status: status === "CANCELLED" ? "cancelled" : "failed" } },
        );
        res.status(200).json({ success: true, result: "not-paid" });
    } catch (error) {
        console.error("[payment] IPN failed", error);
        res.status(500).json({ success: false });
    }
};

export type { PlanId };
