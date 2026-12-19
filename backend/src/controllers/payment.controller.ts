import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import Payment from "../models/payment.model";
import User from "../models/user.model";
import { getInterviewQuota, INTERVIEW_PACK } from "../services/interviewQuota";
import { paymentMode, startCheckout, validatePayment } from "../services/sslcommerz";
import customError from "../utils/customError";

type SignedInUser = { _id?: unknown; role?: string; name?: string; email?: string; phone?: string };
const signedInUser = (req: Request) => (req.user ?? {}) as SignedInUser;

const frontendUrl = () =>
    (process.env.FRONTEND_URL || "https://jobsift.revexstudio.tech").trim().replace(/\/+$/, "");

// Where the customer lands after SSLCommerz: the mock interview page with a result banner.
const resultPage = (result: "success" | "failed" | "cancelled") =>
    `${frontendUrl()}/mock-interview?payment=${result}`;

/** GET /interview/quota - free interviews left this month and paid credits. */
export const getMyInterviewQuota = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await getInterviewQuota(String(signedInUser(req)._id));
        res.status(200).json({ success: true, message: "Interview allowance", data });
    } catch (error) {
        next(error);
    }
};

/** POST /payment/interview-pack - start buying a pack of mock interviews. */
export const buyInterviewPack = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = signedInUser(req);
        if (user.role !== "candidate") return next(customError(403, "Only candidates can buy mock interviews."));
        const mode = paymentMode();
        if (mode === "off") {
            return next(customError(503, "Online payment is not available right now. Please try again later."));
        }

        const tranId = `JS-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
        const payment = await Payment.create({
            user: user._id,
            tranId,
            product: INTERVIEW_PACK.product,
            provider: mode,
            credits: INTERVIEW_PACK.credits,
            amount: INTERVIEW_PACK.price,
            currency: INTERVIEW_PACK.currency,
        });

        // Test mode: JobSift's own test checkout page, where no money moves.
        if (mode === "test") {
            const url = `${frontendUrl()}/mock-interview/checkout?tran=${encodeURIComponent(tranId)}`;
            return res.status(201).json({ success: true, message: "Test payment started", data: { url, tranId, mode } });
        }

        try {
            const url = await startCheckout({
                tranId,
                amount: INTERVIEW_PACK.price,
                currency: INTERVIEW_PACK.currency,
                productName: `${INTERVIEW_PACK.credits} AI mock interviews`,
                customer: { name: user.name ?? "", email: user.email ?? "", phone: user.phone },
            });
            res.status(201).json({ success: true, message: "Payment started", data: { url, tranId, mode } });
        } catch (error) {
            payment.status = "failed";
            payment.failureReason = error instanceof Error ? error.message.slice(0, 300) : "Gateway error";
            await payment.save();
            next(customError(502, "Could not reach the payment gateway. Please try again."));
        }
    } catch (error) {
        next(error);
    }
};

/** GET /payment/my - the signed-in user's purchases, newest first. */
export const listMyPayments = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payments = await Payment.find({ user: signedInUser(req)._id })
            .select("tranId product provider credits amount currency status cardType paidAt createdAt")
            .sort({ createdAt: -1 })
            .limit(50);
        res.status(200).json({ success: true, message: "Payments", data: payments });
    } catch (error) {
        next(error);
    }
};

/**
 * Confirms a payment with SSLCommerz and adds the credits. Safe to run more
 * than once (the customer's return and SSLCommerz's IPN may both arrive):
 * only the call that moves the payment to "paid" adds credits.
 */
async function settlePayment(tranId: string, valId: string): Promise<"success" | "failed"> {
    const payment = await Payment.findOne({ tranId });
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
            { $set: { status: "failed", failureReason: "Payment could not be validated" } }
        );
        return "failed";
    }

    const claimed = await Payment.findOneAndUpdate(
        { _id: payment._id, status: { $ne: "paid" } },
        {
            $set: {
                status: "paid",
                valId: check.valId,
                bankTranId: check.bankTranId,
                cardType: check.cardType,
                paidAt: new Date(),
            },
            $unset: { failureReason: 1 },
        }
    );
    if (claimed) {
        await User.updateOne({ _id: payment.user }, { $inc: { interviewCredits: payment.credits } });
    }
    return "success";
}

const field = (req: Request, name: string) => String((req.body ?? {})[name] ?? "").trim().slice(0, 120);

/** POST /payment/sslcommerz/success - the customer comes back after paying. */
export const sslcommerzSuccess = async (req: Request, res: Response) => {
    try {
        const result = await settlePayment(field(req, "tran_id"), field(req, "val_id"));
        res.redirect(303, resultPage(result));
    } catch (error) {
        console.error("[payment] success callback failed", error);
        res.redirect(303, resultPage("failed"));
    }
};

/** POST /payment/sslcommerz/fail and /cancel - the payment did not go through. */
export const sslcommerzNotPaid = (outcome: "failed" | "cancelled") =>
    async (req: Request, res: Response) => {
        try {
            await Payment.updateOne(
                { tranId: field(req, "tran_id"), status: "pending" },
                { $set: { status: outcome } }
            );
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
            const result = await settlePayment(field(req, "tran_id"), field(req, "val_id"));
            return res.status(200).json({ success: true, result });
        }
        await Payment.updateOne(
            { tranId: field(req, "tran_id"), status: "pending" },
            { $set: { status: status === "CANCELLED" ? "cancelled" : "failed" } }
        );
        res.status(200).json({ success: true, result: "not-paid" });
    } catch (error) {
        console.error("[payment] IPN failed", error);
        res.status(500).json({ success: false });
    }
};

// --- Test mode: a checkout inside JobSift for when no gateway is set up. ---

// The signed-in candidate's own test payment, or an error to pass on.
async function ownTestPayment(req: Request) {
    const tranId = String(req.params.tranId ?? "").slice(0, 80);
    const payment = await Payment.findOne({ tranId, provider: "test" });
    if (!payment || String(payment.user) !== String(signedInUser(req)._id)) {
        return { error: customError(404, "Payment not found.") };
    }
    return { payment };
}

/** GET /payment/test/:tranId - what the test checkout page shows. */
export const getTestPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { payment, error } = await ownTestPayment(req);
        if (error) return next(error);
        res.status(200).json({
            success: true,
            message: "Test payment",
            data: {
                tranId: payment.tranId,
                credits: payment.credits,
                amount: payment.amount,
                currency: payment.currency,
                status: payment.status,
            },
        });
    } catch (err) {
        next(err);
    }
};

/** POST /payment/test/:tranId/pay - confirm a test payment (no money moves). */
export const payTestPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Test payments only work while no real gateway is set up.
        if (paymentMode() !== "test") return next(customError(403, "Test payments are turned off."));
        const { payment, error } = await ownTestPayment(req);
        if (error) return next(error);

        const claimed = await Payment.findOneAndUpdate(
            { _id: payment._id, status: "pending" },
            { $set: { status: "paid", cardType: "TEST", paidAt: new Date() } }
        );
        if (claimed) {
            await User.updateOne({ _id: payment.user }, { $inc: { interviewCredits: payment.credits } });
        } else if (payment.status !== "paid") {
            return next(customError(409, "This payment can no longer be completed."));
        }
        res.status(200).json({ success: true, message: "Test payment completed", data: { result: "success" } });
    } catch (err) {
        next(err);
    }
};

/** POST /payment/test/:tranId/cancel - leave the test checkout without paying. */
export const cancelTestPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { payment, error } = await ownTestPayment(req);
        if (error) return next(error);
        await Payment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "cancelled" } });
        res.status(200).json({ success: true, message: "Payment cancelled", data: { result: "cancelled" } });
    } catch (err) {
        next(err);
    }
};
