import { Request, Router } from "express";
import { Types } from "mongoose";
import authentication from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import Job from "../models/job.model";
import { IUserDocument } from "../models/model-types/userTypes";
import User from "../models/user.model";
import Session from "../models/session.model";
import customError from "../utils/customError";

const router = Router();
router.use(setAuthorization, authentication);

const account = (req: Request) => req.user as IUserDocument | undefined;

router.get("/verification", async (req, res) => {
    const recruiter = account(req);
    if (recruiter?.role !== "recruiter") throw customError(403, "Recruiter account required");
    const user = await User.findById(recruiter._id).select("+recruiterVerification");
    const verification = user?.recruiterVerification;
    res.json({ data: { status: verification?.status ?? "unsubmitted", reason: verification?.reason } });
});

router.put("/verification", async (req, res) => {
    const recruiter = account(req);
    if (recruiter?.role !== "recruiter" || !recruiter.company) {
        throw customError(403, "A recruiter account with a linked company is required");
    }
    const { businessDocument, businessReference, nid } = req.body;
    if (!["tin", "trade-licence"].includes(businessDocument) ||
        typeof businessReference !== "string" || !businessReference.trim() || businessReference.length > 80 ||
        (businessDocument === "tin" && !/^\d{12}$/.test(businessReference.trim())) ||
        typeof nid !== "string" || !/^(?:\d{10}|\d{13}|\d{17})$/.test(nid.trim())) {
        throw customError(400, "Enter a valid TIN or trade licence reference and NID number");
    }
    const result = await User.updateOne({
        _id: recruiter._id,
        "recruiterVerification.status": { $nin: ["verified", "pending"] },
    }, {
        $set: { recruiterVerification: { status: "pending", businessDocument, businessReference: businessReference.trim(), nid: nid.trim() } },
    });
    if (!result.matchedCount) throw customError(409, "Verification is already pending or approved");
    res.json({ data: { status: "pending" } });
});

router.use((req, res, next) => {
    const admin = account(req);
    if (admin?.role !== "admin" || !admin.isVerified || admin.isBlocked || admin.isDeleted) {
        return next(customError(403, "Active admin account required"));
    }
    res.set("Cache-Control", "no-store");
    next();
});

router.get("/dashboard", async (_req, res) => {
    const [users, jobs] = await Promise.all([
        User.countDocuments({ isDeleted: { $ne: true } }),
        Job.aggregate<{ _id: string; count: number; applications: number }>([
            { $group: {
                _id: { $ifNull: ["$status", { $cond: ["$isDraft", "draft", "pending"] }] },
                count: { $sum: 1 },
                applications: { $sum: { $size: { $ifNull: ["$applicants", []] } } },
            } },
        ]),
    ]);
    const byStatus = { draft: 0, pending: 0, published: 0, rejected: 0 };
    let applications = 0;
    for (const job of jobs) {
        byStatus[job._id as keyof typeof byStatus] = job.count;
        applications += job.applications;
    }
    res.json({ data: { users, applications, byStatus } });
});

const pendingJobs = { $or: [{ status: "pending" }, { status: { $exists: false }, isDraft: { $ne: true } }] };

router.get("/users", async (req, res) => {
    const page = Math.max(1, Number.parseInt(String(req.query.page), 10) || 1);
    const filter = { isDeleted: { $ne: true } };
    const [data, total] = await Promise.all([
        User.find(filter).select("name email role company isBlocked +recruiterVerification")
            .populate("company", "name").sort({ _id: 1 }).skip((page - 1) * 20).limit(20),
        User.countDocuments(filter),
    ]);
    res.json({ data, total });
});

router.get("/jobs", async (req, res) => {
    const page = Math.max(1, Number.parseInt(String(req.query.page), 10) || 1);
    const [data, total] = await Promise.all([
        Job.find(pendingJobs).select("title description jobType employmentMode location deadline url recruiter company skillsRequired jobCategory salaryRange experienceLevel tags")
            .populate("company", "name").populate("recruiter", "name email")
            .populate("skillsRequired jobCategory", "name").sort({ _id: 1 }).skip((page - 1) * 20).limit(20),
        Job.countDocuments(pendingJobs),
    ]);
    res.json({ data, total });
});

router.patch("/jobs/:id", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid job ID");
    const { status, reason } = req.body;
    if (status !== "published" && status !== "rejected") throw customError(400, "Choose approve or reject");
    if (status === "rejected" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) {
        throw customError(400, "Enter a rejection reason of up to 500 characters");
    }
    const result = await Job.updateOne({ _id: req.params.id, ...pendingJobs }, {
        $set: { status, isPublished: status === "published", isDraft: false, rejectionReason: status === "rejected" ? reason.trim() : "" },
        $inc: { __v: 1 },
    });
    if (!result.matchedCount) throw customError(409, "This job is no longer awaiting review");
    res.json({ success: true });
});

router.patch("/users/:id/block", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id) || typeof req.body.isBlocked !== "boolean") {
        throw customError(400, "A valid user and block decision are required");
    }
    const result = await User.updateOne(
        { _id: req.params.id, role: { $ne: "admin" }, isDeleted: { $ne: true } },
        { $set: { isBlocked: req.body.isBlocked } }
    );
    if (!result.matchedCount) throw customError(404, "Manageable account not found");
    if (req.body.isBlocked) {
        req.io?.in(req.params.id).disconnectSockets(true);
        await Session.updateMany({ user: req.params.id }, { $set: { isValid: false } });
    }
    res.json({ success: true });
});

router.patch("/users/:id/verification", async (req, res) => {
    const { status, reason } = req.body;
    if (!Types.ObjectId.isValid(req.params.id) || !["verified", "rejected"].includes(status)) {
        throw customError(400, "A valid recruiter and verification decision are required");
    }
    if (status === "rejected" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) {
        throw customError(400, "Enter a rejection reason of up to 500 characters");
    }
    const result = await User.updateOne(
        { _id: req.params.id, role: "recruiter", isDeleted: { $ne: true }, "recruiterVerification.status": "pending" },
        { $set: { recruiterVerification: { status, reason: status === "rejected" ? reason.trim() : undefined } } }
    );
    if (!result.matchedCount) throw customError(409, "This recruiter is no longer awaiting verification");
    res.json({ success: true });
});

export default router;