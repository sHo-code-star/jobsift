import bcrypt from "bcrypt";
import { model, Schema } from "mongoose";
import { IUserDocument, UserModel } from "./model-types/userTypes";

function removePassword(_document: unknown, value: Record<string, unknown>) {
    delete value.password;
    return value;
}

// API responses never include private document references.
function publicUser(document: unknown, value: Record<string, unknown>) {
    delete value.identityVerification;
    return removePassword(document, value);
}

const userSchema = new Schema<IUserDocument, UserModel>(
    {
        name: String,
        email: { type: String, required: true, unique: true },
        password: {
            type: String,
            select: false,
            required: function () {
                return !this.isOAuthUser;
            },
        },
        role: {
            type: String,
            enum: ["candidate", "recruiter", "admin"],
            default: "candidate",
        },
        recruiterVerification: {
            type: new Schema({
                status: { type: String, enum: ["pending", "verified", "rejected"], required: true },
                businessDocument: { type: String, enum: ["tin", "trade-licence"] },
                businessReference: String,
                nid: String,
                reason: String,
            }, { _id: false }),
            select: false,
        },
        // Legal documents reviewed by an admin. Hidden unless explicitly selected.
        identityVerification: {
            type: new Schema({
                status: { type: String, enum: ["pending", "verified", "rejected"], required: true },
                documents: [new Schema({
                    kind: { type: String, enum: ["nid", "passport", "driving-licence", "company-id", "trade-licence"], required: true },
                    publicId: { type: String, required: true },
                    resourceType: String,
                    format: String,
                    originalName: String,
                    uploadedAt: Date,
                }, { _id: false })],
                reason: String,
                submittedAt: Date,
                reviewedAt: Date,
                // True while only a later-added trade licence is under review
                // (the person's own documents were already approved).
                licenceOnlyReview: Boolean,
            }, { _id: false }),
            select: false,
        },
        // Set when an admin approves the legal documents (candidates need it to apply).
        isIdentityVerified: { type: Boolean, default: false },
        // Recruiters may add their company's trade licence (optional); once approved
        // the company gets its own Verified badge.
        hasTradeLicence: { type: Boolean, default: false },
        // The person's public "Verified" badge: set when an admin approves their documents.
        hasVerifiedBadge: { type: Boolean, default: false },
        company: { type: Schema.Types.ObjectId, ref: "Company" },
        isOAuthUser: {
            type: Boolean,
            default: false,
        },
        phone: { type: String },
        location: String,
        experience: String,
        skills: [String],
        bio: {
            type: String,
            default: "",
        },
        educations: [
            {
                degree: String,
                institution: String,
                startDate: Date,
                endDate: Date,
            },
        ],
        resume: String,
        about: String,
        profilePicture: String,
        isAvailableForHire: { type: Boolean, default: false },
        isVerified: { type: Boolean, default: false },
        isDeleted: { type: Boolean, default: false },
        isBlocked: { type: Boolean, default: false },
        isOnline: { type: Boolean, default: false },
        lastSeen: { type: Date, default: Date.now },
        jobPreferences: {
            jobType: {
                type: String,
                enum: ["full-time", "part-time", "contract", "internship"],
            },
            workMode: {
                type: String,
                enum: ["Remote", "Hybrid", "Onsite", "Any"],
            },
            preferredLocation: String,
            expectedSalary: Number,
        },
        // Premium features: each is open until its date (30-day passes).
        premium: {
            interviewsUntil: Date,
            learningUntil: Date,
            // The end date each automatic e-mail was sent for, so it goes out once per pass.
            interviewsReminded: Date,
            interviewsEndNoticed: Date,
            learningReminded: Date,
            learningEndNoticed: Date,
        },
        // Fair-use counters for the paid AI features, per month (Bangladesh time).
        interviewMonth: String,
        interviewsThisMonth: { type: Number, default: 0, min: 0 },
        practiceMonth: String,
        practiceThisMonth: { type: Number, default: 0, min: 0 },
        // Daily job-alert digest e-mails; in-app alerts are always sent.
        jobAlertEmails: { type: Boolean, default: true },
        socialLinks: [
            {
                platform: {
                    type: String,
                    enum: [
                        "LinkedIn",
                        "GitHub",
                        "Twitter",
                        "Facebook",
                        "Instagram",
                        "Other",
                    ],
                },
                url: String,
                logo: String,
            },
        ],
        notifications: [{ type: Schema.Types.ObjectId, ref: "Notification" }],
        appliedJobs: [
            {
                jobId: { type: Schema.Types.ObjectId, ref: "Job" },
                dateApplied: { type: Date, default: Date.now },
            },
        ],
        savedJobs: [
            {
                jobId: { type: Schema.Types.ObjectId, ref: "Job" },
                dateSaved: { type: Date, default: Date.now },
            },
        ],
        savedCandidates: [
            {
                candidateId: { type: Schema.Types.ObjectId, ref: "User" },
                dateSaved: { type: Date, default: Date.now },
            },
        ],
        savedRecruiters: [
            {
                recruiterId: { type: Schema.Types.ObjectId, ref: "User" },
                dateSaved: { type: Date, default: Date.now },
            },
        ],
        savedCompanies: [
            {
                companyId: { type: Schema.Types.ObjectId, ref: "Company" },
                dateSaved: { type: Date, default: Date.now },
            },
        ],
    },
    {
        timestamps: true,
        toJSON: { transform: publicUser },
        toObject: { transform: removePassword },
    }
);

// Pre-save hook for password hashing
userSchema.pre<IUserDocument>("save", async function (next) {
    if (!this.isModified("password")) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

const User = model<IUserDocument, UserModel>("User", userSchema);
export default User;