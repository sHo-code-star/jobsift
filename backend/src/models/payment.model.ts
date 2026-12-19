import { model, Schema, Types } from "mongoose";

// One purchase of a premium plan.
// - "jobsift-pay": JobSift's own simulated gateway. The customer scans a QR
//   code (or types a short code) on their phone and approves with a one-time
//   code e-mailed to their account. No real money moves.
// - "sslcommerz": a real gateway; access is granted only after SSLCommerz's
//   validation API confirms the payment.
// Access is granted once, by whichever call moves the payment to "paid".
const paymentSchema = new Schema(
    {
        user: { type: Types.ObjectId, ref: "User", required: true, index: true },
        // Our own order number, shown to the customer and sent to gateways as tran_id.
        tranId: { type: String, required: true, unique: true },
        // The plan bought ("interview-pack" is from the earlier interview packs).
        product: { type: String, enum: ["interview-pro", "learning-pro", "jobsift-pro", "interview-pack"], required: true },
        provider: { type: String, enum: ["jobsift-pay", "sslcommerz", "test"], default: "jobsift-pay" },
        credits: { type: Number, min: 1 },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: "BDT" },
        status: {
            type: String,
            enum: ["pending", "paid", "failed", "cancelled", "expired"],
            default: "pending",
            index: true,
        },
        // The checkout stops accepting approval after this time.
        expiresAt: Date,

        // JobSift Pay: the QR link holds payToken (secret); shortCode is the
        // number a customer can type instead of scanning.
        payToken: { type: String, unique: true, sparse: true, select: false },
        shortCode: { type: String, unique: true, sparse: true },
        // One-time approval code, stored only as a hash.
        otpHash: { type: String, select: false },
        otpExpiresAt: Date,
        otpSentAt: Date,
        otpSends: { type: Number, default: 0 },
        otpAttempts: { type: Number, default: 0 },
        method: String,

        // Details returned by SSLCommerz after validation.
        valId: String,
        bankTranId: String,
        cardType: String,
        paidAt: Date,
        failureReason: String,
    },
    { timestamps: true }
);

const Payment = model("Payment", paymentSchema);
export default Payment;
