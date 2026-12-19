import mongoose from "mongoose";

const transcriptLineSchema = new mongoose.Schema(
    {
        role: { type: String, enum: ["user", "assistant"], required: true },
        content: { type: String, required: true },
    },
    { _id: false },
);

const categoryScoreSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        score: { type: Number, min: 0, max: 100, required: true },
        comment: { type: String, default: "" },
    },
    { _id: false },
);

const interviewSchema = new mongoose.Schema(
    {
        role: { type: String, required: true },
        // technical | behavioural | mixed
        type: { type: String, required: true },
        level: { type: String, required: true },
        questions: { type: [String], default: [] },
        techstack: { type: [String], default: [] },
        companyName: String,
        userid: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        jobid: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Job",
            required: true,
        },
        // How the interview was paid for: "pro" for a premium pass (older
        // records may say "free" or "paid" from the earlier interview packs).
        billing: { type: String, enum: ["free", "paid", "pro"] },
        status: {
            type: String,
            enum: ["ready", "completed"],
            default: "ready",
        },
        transcript: { type: [transcriptLineSchema], default: [] },
        feedback: {
            totalScore: { type: Number, min: 0, max: 100 },
            categoryScores: { type: [categoryScoreSchema], default: undefined },
            strengths: { type: [String], default: undefined },
            areasForImprovement: { type: [String], default: undefined },
            finalAssessment: String,
            createdAt: Date,
        },
    },
    {
        timestamps: true,
    },
);

const InterViewModel = mongoose.model("InterView", interviewSchema);

export default InterViewModel;