import { model, Schema, Types } from "mongoose";

const companySchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        description: {
            type: String,
        },
        industry: {
            type: String,
        },
        size: {
            type: String,
        },
        foundedYear: {
            type: Number,
        },
        website: {
            type: String,
        },
        location: {
            type: String,
        },
        logo: {
            type: String,
        },
        banner: {
            type: String,
        },

        jobs: [
            {
                type: Types.ObjectId,
                ref: "Job",
            },
        ],
        socialLinks: [
            {
                platform: {
                    type: String,
                },
                url: {
                    type: String,
                },
            },
        ],
        isVerified: {
            type: Boolean,
            default: true,
        },
        // "Verified company" badge: an admin approved the company's trade licence.
        hasVerifiedBadge: {
            type: Boolean,
            default: false,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        followers: [
            {
                type: Types.ObjectId,
                ref: "User",
            },
        ],
    },
    {
        timestamps: true,
    }
);

const Company = model("Company", companySchema);
export default Company;
