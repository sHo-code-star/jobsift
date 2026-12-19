import { model, Schema, Types } from "mongoose";

// One purchase of mock interviews. Through SSLCommerz, credits are added only
// after the gateway's validation API confirms the payment; in test mode (no
// gateway set up) the customer confirms on a test checkout page. Credits are
// added only once either way.
const paymentSchema = new Schema(
    {
        user: { type: Types.ObjectId, ref: "User", required: true, index: true },
        // Our own transaction id, sent to SSLCommerz as tran_id.
        tranId: { type: String, required: true, unique: true },
        product: { type: String, enum: ["interview-pack"], required: true },
        // "test" when no payment gateway is set up: no real money moves.
        provider: { type: String, enum: ["sslcommerz", "test"], default: "sslcommerz" },
        credits: { type: Number, required: true, min: 1 },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: "BDT" },
        status: {
            type: String,
            enum: ["pending", "paid", "failed", "cancelled"],
            default: "pending",
            index: true,
        },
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
