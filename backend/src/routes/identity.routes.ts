import { Request, Router } from "express";
import authentication from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import { IUserDocument } from "../models/model-types/userTypes";
import Company from "../models/company.model";
import User from "../models/user.model";
import { documentLabels, documentUpload, storeIdentityDocuments, storeTradeLicence } from "../services/identityDocuments";
import { notifyAdmins } from "../services/notify";
import customError from "../utils/customError";

// Candidates and recruiters submit their legal documents here; an admin reviews them.
const router = Router();
router.use(setAuthorization, authentication);

const account = (req: Request) => req.user as IUserDocument | undefined;

router.get("/", async (req, res) => {
    const user = account(req);
    if (user?.role !== "candidate" && user?.role !== "recruiter") {
        throw customError(403, "Candidate or recruiter account required");
    }
    const stored = await User.findById(user._id).select("+identityVerification").lean();
    const company = user.role === "recruiter" && stored?.company
        ? await Company.findById(stored.company).select("hasVerifiedBadge").lean()
        : null;
    const verification = stored?.identityVerification;
    res.json({
        data: {
            role: user.role,
            status: verification?.status ?? "unsubmitted",
            reason: verification?.reason,
            hasTradeLicence: (verification?.documents ?? []).some((document) => document.kind === "trade-licence"),
            hasVerifiedBadge: Boolean(stored?.hasVerifiedBadge),
            companyVerified: Boolean(company?.hasVerifiedBadge),
            submittedAt: verification?.submittedAt,
            documents: (verification?.documents ?? []).map((document) => ({
                kind: document.kind,
                label: documentLabels[document.kind],
            })),
        },
    });
});

router.post("/", (req, res, next) => {
    documentUpload(req, res, (error: unknown) => {
        if (error && (error as { code?: string }).code === "LIMIT_FILE_SIZE") {
            return next(customError(400, "Each document must be 5 MB or smaller"));
        }
        next(error as Error | undefined);
    });
}, async (req, res) => {
    const user = account(req);
    if (user?.role !== "candidate" && user?.role !== "recruiter") {
        throw customError(403, "Candidate or recruiter account required");
    }
    const current = await User.findById(user._id).select("+identityVerification").lean();
    const status = current?.identityVerification?.status;
    const existingDocuments = current?.identityVerification?.documents ?? [];
    const hasLicence = existingDocuments.some((document) => document.kind === "trade-licence");

    // A recruiter who already sent their ID can add the trade licence later to earn the badge.
    if (user.role === "recruiter" && (status === "pending" || status === "verified") && !hasLicence) {
        const licence = await storeTradeLicence(req);
        await User.updateOne(
            { _id: user._id },
            {
                $push: { "identityVerification.documents": licence },
                $set: {
                    "identityVerification.status": "pending",
                    "identityVerification.submittedAt": new Date(),
                    "identityVerification.licenceOnlyReview": status === "verified",
                    hasTradeLicence: true,
                },
            }
        );
        await notifyAdmins(req.io, {
            sender: user._id,
            type: "system",
            message: `${user.name || user.email} added a trade licence for review.`,
            link: "/admin",
        });
        res.json({ success: true, data: { status: "pending" } });
        return;
    }

    if (status === "pending" || status === "verified") {
        throw customError(409, status === "pending"
            ? "Your documents are already waiting for review"
            : "Your documents are already approved");
    }

    const documents = await storeIdentityDocuments(req, user.role);
    await User.updateOne(
        { _id: user._id },
        {
            $set: {
                identityVerification: { status: "pending", documents, submittedAt: new Date() },
                isIdentityVerified: false,
                hasVerifiedBadge: false,
                hasTradeLicence: documents.some((document) => document.kind === "trade-licence"),
            },
        }
    );
    await notifyAdmins(req.io, {
        sender: user._id,
        type: "system",
        message: `${user.name || user.email} submitted legal documents for review.`,
        link: "/admin",
    });
    res.json({ success: true, data: { status: "pending" } });
});

export default router;
