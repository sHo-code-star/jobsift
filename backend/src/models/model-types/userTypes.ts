import { Document, Model, Schema, Types } from "mongoose";

// Main user schema fields
interface IUser {
    name?: string;
    email: string;
    password: string;
    role?: "candidate" | "recruiter" | "admin";
    recruiterVerification?: {
        status: "pending" | "verified" | "rejected";
        businessDocument?: "tin" | "trade-licence";
        businessReference?: string;
        nid?: string;
        reason?: string;
    };
    company?: Types.ObjectId;
    phone?: string;
    location?: string;
    experience?: string;
    resume?: string;
    isOAuthUser?: boolean;
    about?: string;
    bio?: string;
    profilePicture?: string;
    isAvailableForHire?: boolean;
    isVerified?: boolean;
    isDeleted?: boolean;
    isBlocked?: boolean;
    isOnline?: boolean;
    lastSeen?: Date;
    identityVerification?: {
        status: "pending" | "verified" | "rejected";
        documents: {
            kind: "nid" | "passport" | "driving-licence" | "company-id" | "trade-licence";
            publicId: string;
            resourceType?: string;
            format?: string;
            originalName?: string;
            uploadedAt?: Date;
        }[];
        reason?: string;
        submittedAt?: Date;
        licenceOnlyReview?: boolean;
        reviewedAt?: Date;
    };
    isIdentityVerified?: boolean;
    // Premium access (30-day passes) and fair-use counters.
    premium?: {
        interviewsUntil?: Date;
        learningUntil?: Date;
        interviewsReminded?: Date;
        interviewsEndNoticed?: Date;
        learningReminded?: Date;
        learningEndNoticed?: Date;
    };
    interviewMonth?: string;
    interviewsThisMonth?: number;
    practiceMonth?: string;
    practiceThisMonth?: number;
    // Daily job-alert digest e-mails (in-app alerts are always on).
    jobAlertEmails?: boolean;
    hasTradeLicence?: boolean;
    hasVerifiedBadge?: boolean;
    jobPreferences?: {
        jobType?: "full-time" | "part-time" | "contract" | "internship";
        workMode?: "Remote" | "Hybrid" | "Onsite" | "Any";
        preferredLocation?: string;
        expectedSalary?: number;
    };
    socialLinks?: {
        platform:
            | "LinkedIn"
            | "GitHub"
            | "Twitter"
            | "Facebook"
            | "Instagram"
            | "Other";
        url: string;
        logo: string;
    }[];
    skills?: String[];
    educations?: {
        degree?: string;
        institution?: string;
        startDate?: Date;
        endDate?: Date;
    }[];
    notifications?: Schema.Types.ObjectId[];
    appliedJobs?: {
        jobId: Schema.Types.ObjectId;
        dateApplied: Date;
    }[];
    savedJobs?: {
        jobId: Schema.Types.ObjectId;
        dateSaved: Date;
    }[];
    savedCandidates?: {
        candidateId: Schema.Types.ObjectId;
        dateSaved: Date;
    }[];
    savedRecruiters?: {
        recruiterId: Schema.Types.ObjectId;
        dateSaved: Date;
    }[];
    savedCompanies?: {
        companyId: Schema.Types.ObjectId;
        dateSaved: Date;
    }[];
}

// Combine with Document for model typing
export type IUserDocument = IUser & Document & { _id: Schema.Types.ObjectId };
export type UserModel = Model<IUserDocument>;