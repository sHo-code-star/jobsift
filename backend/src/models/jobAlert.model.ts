import { model, Schema, Types } from "mongoose";

// A newly approved job that matches a candidate. The candidate is told in the
// app straight away; e-mails go out once a day as a digest (emailedAt is set
// when the digest that included this job was sent).
const jobAlertSchema = new Schema(
    {
        user: { type: Types.ObjectId, ref: "User", required: true },
        job: { type: Types.ObjectId, ref: "Job", required: true },
        score: { type: Number, required: true, min: 0, max: 100 },
        emailedAt: { type: Date, default: null, index: true },
    },
    { timestamps: true }
);

jobAlertSchema.index({ user: 1, job: 1 }, { unique: true });

const JobAlert = model("JobAlert", jobAlertSchema);
export default JobAlert;
