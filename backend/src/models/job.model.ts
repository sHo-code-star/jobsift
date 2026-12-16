import { model, Schema, Types } from "mongoose";

const applicationUpdateSchema = new Schema({
    candidate: { type: Schema.Types.ObjectId, required: true },
    sender: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true },
    status: { type: String, required: true },
    note: String,
    nextAttemptAt: { type: Date, default: Date.now },
    attempts: { type: Number, default: 0 },
    notified: { type: Boolean, default: false },
    emailed: { type: Boolean, default: false },
});

const jobSchema = new Schema(
    {
        jobId: {
            type: Number,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            default: "",
        },
        jobType: {
            type: String,
            required: true,
            default: "full-time",
        },
        url: {
            type: String,
        },
        employmentMode: {
            type: String,
            default: "Remote",
        },
        location: {
            type: String,
        },
        salaryRange: {
            min: { type: Number },
            max: { type: Number },
            // BDT (Taka) or USD. Jobs saved before this field existed are shown as USD.
            currency: { type: String, enum: ["BDT", "USD"] },
        },
        experienceLevel: {
            type: String,
            enum: ["entry", "mid", "senior", "lead"],
            default: "entry",
        },

        company: {
            type: Types.ObjectId,
            ref: "Company",
        },
        recruiter: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        skillsRequired: [
            {
                type: Schema.Types.ObjectId,
                ref: "Skill",
            },
        ],
        jobCategory: [
            {
                type: Schema.Types.ObjectId,
                ref: "JobCategory",
                required: true,
            },
        ],

        openings: {
            type: Date,
            default: Date.now(),
        },
        deadline: {
            type: Date,
        },
        status: { type: String, enum: ["draft", "pending", "published", "rejected"] },
        rejectionReason: String,
        isDraft: {
            type: Boolean,
            default: false,
        },
        isPublished: {
            type: Boolean,
            default: false,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        isFeatured: {
            type: Boolean,
            default: false,
        },
        applicationUpdates: { type: [applicationUpdateSchema], select: false },
        applicants: [
            {
                candidateId: {
                    type: Types.ObjectId,
                    ref: "User",
                },
                user: {
                    type: String,
                },
                jobTitle: String,
                resume: {
                    type: String,
                },
                coverLetter: {
                    type: String,
                },
                dateApplied: {
                    type: Date,
                    default: Date.now,
                },
                status: {
                    type: String,
                    enum: [
                        "applied",
                        "reviewing",
                        "shortlisted",
                        "interview",
                        "offered",
                        "hired",
                        "rejected",
                    ],
                    default: "applied",
                },
                statusNote: {
                    type: String,
                    maxlength: 500,
                    default: "",
                },
                statusHistory: [
                    {
                        status: {
                            type: String,
                            enum: ["applied", "reviewing", "shortlisted", "interview", "offered", "hired", "rejected"],
                            required: true,
                        },
                        note: { type: String, maxlength: 500, default: "" },
                        changedAt: { type: Date, default: Date.now },
                        changedBy: { type: Types.ObjectId, ref: "User" },
                    },
                ],
            },
        ],
        tags: {
            type: [String],
            default: [],
        },
        views: {
            type: Number,
            default: 0,
        },
        bookmarkedBy: [
            {
                type: Types.ObjectId,
                ref: "User",
            },
        ],
        // Candidates who already got the "deadline is close" e-mail for this job.
        deadlineRemindersSent: { type: [{ type: Types.ObjectId, ref: "User" }], default: [], select: false },
    },
    {
        timestamps: true,
        optimisticConcurrency: true,
    }
);

jobSchema.index({ "applicationUpdates.nextAttemptAt": 1 }, { sparse: true });
jobSchema.index({ title: "text", description: "text", location: "text" });

const Job = model("Job", jobSchema);
export default Job;