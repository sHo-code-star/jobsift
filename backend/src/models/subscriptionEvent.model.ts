import { model, Schema, Types } from "mongoose";

// The history of a candidate's Pro plan, for admins: purchases, admin changes
// and the automatic reminders and endings. `by` is the admin who made a change;
// it is empty for purchases and for the automatic checks.
const subscriptionEventSchema = new Schema(
    {
        user: { type: Types.ObjectId, ref: "User", required: true, index: true },
        action: {
            type: String,
            enum: ["purchased", "extended", "cancelled", "ending-soon", "expired"],
            required: true,
        },
        features: [{ type: String, enum: ["interviews", "learning"] }],
        plan: String,
        tranId: String,
        amount: Number,
        days: Number,
        until: Date,
        reason: { type: String, maxlength: 300 },
        by: { type: Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

subscriptionEventSchema.index({ createdAt: -1 });

const SubscriptionEvent = model("SubscriptionEvent", subscriptionEventSchema);
export default SubscriptionEvent;
