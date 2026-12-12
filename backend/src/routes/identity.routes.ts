import { Request, Router } from "express";
import authentication from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import { IUserDocument } from "../models/model-types/userTypes";
import User from "../models/user.model";
import { documentLabels, documentUpload, storeIdentityDocuments } from "../services/identityDocuments";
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
    const verification = stored?.identityVerification;
    res.json({
        data: {
            role: user.role,
            status: verification?.status ?? "unsubmitted",
            reason: verification?.reason,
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
