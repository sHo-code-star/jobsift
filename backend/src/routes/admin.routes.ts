import { Request, Router } from "express";
import { convert } from "html-to-text";
import { FilterQuery, Types } from "mongoose";
import authentication from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";
import Company from "../models/company.model";
import Job from "../models/job.model";
import { IUserDocument } from "../models/model-types/userTypes";
import User from "../models/user.model";
import Session from "../models/session.model";
import subscriptionsRouter from "./adminSubscriptions.routes";
import { alertMatchingCandidates } from "../services/jobAlerts";
import { notifyAdmins, notifyUser } from "../services/notify";
import { sendDocumentsReviewedEmail } from "../services/accountEmails";
import customError from "../utils/customError";
import { jobReviewStatus } from "../utils/jobVisibility";
import { documentLabels, earnsVerifiedBadge, signedDocumentUrl, StoredDocument } from "../services/identityDocuments";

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
    await notifyAdmins(req.io, {
        sender: recruiter._id,
        type: "system",
        message: `${recruiter.name || recruiter.email} submitted recruiter verification for review.`,
        link: "/admin",
    });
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

// Pro plans: subscribers, payments, cancel and extend.
router.use("/subscriptions", subscriptionsRouter);

router.get("/dashboard", async (_req, res) => {
    const [users, jobs, pendingVerifications, pendingDocuments] = await Promise.all([
        User.countDocuments({ isDeleted: { $ne: true } }),
        Job.aggregate<{ _id: string; count: number; applications: number }>([
            { $group: {
                _id: { $ifNull: ["$status", { $cond: ["$isDraft", "draft", "pending"] }] },
                count: { $sum: 1 },
                applications: { $sum: { $size: { $ifNull: ["$applicants", []] } } },
            } },
        ]),
        User.countDocuments({
            role: "recruiter", isDeleted: { $ne: true }, "recruiterVerification.status": "pending",
        }),
        User.countDocuments({ isDeleted: { $ne: true }, "identityVerification.status": "pending" }),
    ]);
    const now = new Date();
    const subscribers = await User.countDocuments({
        role: "candidate",
        isDeleted: { $ne: true },
        $or: [{ "premium.interviewsUntil": { $gt: now } }, { "premium.learningUntil": { $gt: now } }],
    });
    const byStatus = { draft: 0, pending: 0, published: 0, rejected: 0 };
    let applications = 0;
    for (const job of jobs) {
        byStatus[job._id as keyof typeof byStatus] = job.count;
        applications += job.applications;
    }
    res.json({ data: { users, applications, byStatus, pendingVerifications, pendingDocuments, subscribers } });
});

const pendingJobs = { $or: [{ status: "pending" }, { status: null, isDraft: { $ne: true } }] };
const draftJobs = { $or: [{ status: "draft" }, { status: null, isDraft: true }] };
const pageSize = 20;
const getPage = (value: unknown) => Math.min(100000, Math.max(1, Number.parseInt(String(value), 10) || 1));

const lastPage = (total: number) => Math.max(1, Math.ceil(total / pageSize));

function searchPattern(value: unknown) {
    if (typeof value !== "string" || !value.trim()) return undefined;
    return new RegExp(value.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

function accountSearch(query: Request["query"]): FilterQuery<IUserDocument> {
    const filter: FilterQuery<IUserDocument> = { isDeleted: { $ne: true } };
    const pattern = searchPattern(query.search);
    if (pattern) filter.$or = [{ name: pattern }, { email: pattern }];
    if (query.role === "candidate" || query.role === "recruiter" || query.role === "admin") filter.role = query.role;
    if (query.access === "active" || query.access === "unverified") {
        filter.isBlocked = { $ne: true };
        filter.isVerified = query.access === "active" ? true : { $ne: true };
    }
    if (query.access === "blocked") filter.isBlocked = true;
    if (query.verification === "unsubmitted") {
        filter.role = "recruiter";
        filter["recruiterVerification.status"] = { $exists: false };
    } else if (query.verification === "pending" || query.verification === "verified" || query.verification === "rejected") {
        filter.role = "recruiter";
        filter["recruiterVerification.status"] = query.verification;
    }
    return filter;
}

router.get("/users", async (req, res) => {
    const page = getPage(req.query.page);
    const filter = accountSearch(req.query);
    const findAccounts = (requestedPage: number) => User.find(filter)
        .select("name email role company isBlocked isVerified createdAt +recruiterVerification")
        .populate("company", "name").sort({ createdAt: -1, _id: -1 })
        .skip((requestedPage - 1) * pageSize).limit(pageSize).lean();
    let [accounts, total] = await Promise.all([findAccounts(page), User.countDocuments(filter)]);
    const resultPage = Math.min(page, lastPage(total));
    if (total > 0 && page !== resultPage) accounts = await findAccounts(resultPage);
    const data = accounts.map(({ recruiterVerification, ...user }) => ({
        ...user,
        verificationStatus: user.role === "recruiter" ? recruiterVerification?.status ?? "unsubmitted" : undefined,
    }));
    res.json({ data, total, page: resultPage });
});

router.get("/users/:id/verification", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid recruiter ID");
    const user = await User.findOne({ _id: req.params.id, role: "recruiter", isDeleted: { $ne: true } })
        .select("+recruiterVerification");
    if (!user) throw customError(404, "Recruiter not found");
    res.json({ data: user.recruiterVerification ?? { status: "unsubmitted" } });
});

router.patch("/users/:id/profile", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid user ID");
    const { name } = req.body;
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
        throw customError(400, "Enter a display name of up to 100 characters");
    }
    const result = await User.updateOne(
        { _id: req.params.id, role: { $ne: "admin" }, isDeleted: { $ne: true } },
        { $set: { name: name.trim() } },
        { runValidators: true }
    );
    if (!result.matchedCount) throw customError(404, "Manageable account not found");
    res.json({ success: true });
});

router.get("/jobs", async (req, res) => {
    const page = getPage(req.query.page);
    const { status = "pending" } = req.query;
    const statusFilter = status === "pending" ? pendingJobs : status === "draft" ? draftJobs
        : status === "featured" ? { status: "published", isFeatured: true }
        : status === "published" || status === "rejected" ? { status } : {};
    const pattern = searchPattern(req.query.search);
    const filter = pattern
        ? { $and: [statusFilter, { $or: [{ title: pattern }, { location: pattern }] }] }
        : statusFilter;
    const findJobs = (requestedPage: number) => Job.find(filter)
        .select("title location jobType deadline status isDraft isFeatured jobId company recruiter createdAt")
        .populate("company", "name").populate("recruiter", "name email")
        .sort({ createdAt: -1, _id: -1 }).skip((requestedPage - 1) * pageSize).limit(pageSize).lean();
    let [jobs, total] = await Promise.all([findJobs(page), Job.countDocuments(filter)]);
    const resultPage = Math.min(page, lastPage(total));
    if (total > 0 && page !== resultPage) jobs = await findJobs(resultPage);
    res.json({ data: jobs.map((job) => ({ ...job, status: jobReviewStatus(job) })), total, page: resultPage });
});

router.get("/jobs/:id", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid job ID");
    const job = await Job.findById(req.params.id)
        .select("title description jobType employmentMode location deadline url recruiter company skillsRequired jobCategory salaryRange experienceLevel jobId status isDraft rejectionReason __v createdAt")
        .populate("company", "name").populate("recruiter", "name email")
        .populate("skillsRequired jobCategory", "name").lean();
    if (!job) throw customError(404, "Job not found");
    res.json({
        data: {
            ...job,
            revision: job.__v ?? 0,
            status: jobReviewStatus(job),
            description: convert(String(job.description ?? ""), { wordwrap: false }),
        },
    });
});

const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function revisionFilter(revision: number) {
    return revision === 0 ? { __v: { $in: [0, null] } } : { __v: revision };
}

router.patch("/jobs/:id/content", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid job ID");
    const { title, location, description, jobType, employmentMode, experienceLevel, deadline, revision } = req.body;
    if (!Number.isSafeInteger(revision) || revision < 0) throw customError(400, "Reload the job before editing");
    const fields = { title, location, description };
    const limits = { title: 160, location: 160, description: 15000 };
    const updates: Record<string, string | Date> = {};
    for (const field of ["title", "location", "description"] as const) {
        const value: unknown = fields[field];
        if (value === undefined) continue;
        if (typeof value !== "string" || value.trim().length > limits[field] || (field === "title" && !value.trim())) {
            throw customError(400, `Enter a valid ${field} of up to ${limits[field]} characters`);
        }
        const trimmed = value.trim();
        updates[field] = field === "description"
            ? trimmed.replace(/[&<>"']/g, (character) => htmlEntities[character]).replace(/\r?\n/g, "<br>")
            : trimmed;
    }
    const choices = [
        { field: "jobType", value: jobType, options: ["full-time", "part-time", "contract", "internship"] },
        { field: "employmentMode", value: employmentMode, options: ["Remote", "Hybrid", "Onsite"] },
        { field: "experienceLevel", value: experienceLevel, options: ["entry", "mid", "senior", "lead"] },
    ];
    for (const { field, value, options } of choices) {
        if (value === undefined) continue;
        if (!options.includes(value)) throw customError(400, "Choose a valid job type, work setting, or experience level");
        updates[field] = value;
    }
    if (deadline !== undefined) {
        const date = typeof deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(deadline)
            ? new Date(deadline) : new Date(NaN);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== deadline) {
            throw customError(400, "Enter a valid application deadline");
        }
        updates.deadline = date;
    }
    if (!Object.keys(updates).length) throw customError(400, "Change at least one job field");
    const result = await Job.updateOne(
        { _id: req.params.id, ...revisionFilter(revision) },
        { $set: updates, $inc: { __v: 1 } },
        { runValidators: true },
    );
    if (!result.matchedCount) throw customError(409, "This job has changed. Reopen it before editing");
    res.json({ success: true });
});

router.patch("/jobs/:id", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid job ID");
    const { status, reason, revision } = req.body;
    if (revision !== undefined && (!Number.isSafeInteger(revision) || revision < 0)) {
        throw customError(400, "Reload the job before reviewing");
    }
    if (status !== "published" && status !== "rejected") throw customError(400, "Choose approve or reject");
    if (status === "rejected" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) {
        throw customError(400, "Enter a rejection reason of up to 500 characters");
    }
    const job = await Job.findOneAndUpdate({ _id: req.params.id, ...pendingJobs, ...(revision !== undefined ? revisionFilter(revision) : {}) }, {
        $set: { status, isPublished: status === "published", isDraft: false, rejectionReason: status === "rejected" ? reason.trim() : "" },
        $inc: { __v: 1 },
    }, { projection: { title: 1, recruiter: 1 } });
    if (!job) throw customError(409, "This job has changed. Reopen it before reviewing");
    if (job.recruiter) {
        await notifyUser(req.io, {
            recipient: job.recruiter,
            sender: account(req)?._id,
            type: "job",
            message: status === "published"
                ? `Your job "${job.title}" was approved and is now live.`
                : `Your job "${job.title}" was not approved. Reason: ${reason.trim()}`,
            link: `/profile/${job.recruiter}/my-jobs?page=1&status=${status}`,
        });
    }
    // Tell matching candidates about the new job (in the background).
    if (status === "published") void alertMatchingCandidates(req.io, [job._id]);
    res.json({ success: true });
});

// Feature or unfeature a published job; featured jobs appear in the home page's featured section.
router.patch("/jobs/:id/featured", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id) || typeof req.body?.isFeatured !== "boolean") {
        throw customError(400, "A valid job and featured choice are required");
    }
    const { isFeatured } = req.body;
    const job = await Job.findOneAndUpdate(
        // Only published jobs can be featured; unfeaturing is always allowed.
        { _id: req.params.id, ...(isFeatured ? { status: "published", isPublished: true } : {}) },
        { $set: { isFeatured } },
        { projection: { title: 1, recruiter: 1, isFeatured: 1 } },
    );
    if (!job) throw customError(409, "Only published jobs can be featured");
    if (isFeatured && !job.isFeatured && job.recruiter) {
        await notifyUser(req.io, {
            recipient: job.recruiter,
            sender: account(req)?._id,
            type: "job",
            message: `Your job "${job.title}" is now featured on the JobSift home page.`,
            link: `/job/${job._id}`,
        });
    }
    res.json({ success: true, data: { isFeatured } });
});

// Approve, reject or delete many jobs at once from the admin job list.
router.post("/jobs/bulk", async (req, res) => {
    const { ids, action, reason } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100 ||
        !ids.every((id) => typeof id === "string" && Types.ObjectId.isValid(id))) {
        throw customError(400, "Select between 1 and 100 jobs");
    }
    if (!["approve", "reject", "delete"].includes(action)) throw customError(400, "Choose approve, reject or delete");
    if (action === "reject" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) {
        throw customError(400, "Enter a rejection reason of up to 500 characters");
    }
    const uniqueIds = [...new Set(ids as string[])];
    const admin = account(req)?._id;

    if (action === "delete") {
        const jobs = await Job.find({ _id: { $in: uniqueIds } }).select("title recruiter jobId").lean();
        // Like the recruiter delete: keep jobs whose candidate updates are still being delivered.
        const deleted = await Job.deleteMany({ _id: { $in: uniqueIds }, "applicationUpdates.0": { $exists: false } });
        const remaining = new Set(
            (await Job.find({ _id: { $in: uniqueIds } }).select("_id").lean()).map((job) => String(job._id)),
        );
        await Promise.all(jobs
            .filter((job) => !remaining.has(String(job._id)) && job.recruiter)
            .map((job) => notifyUser(req.io, {
                recipient: job.recruiter!,
                sender: admin,
                type: "job",
                message: `Your job "${job.title}" was removed by an admin.`,
                link: `/profile/${job.recruiter}/my-jobs?page=1`,
            })));
        res.json({ success: true, data: { updated: deleted.deletedCount, skipped: uniqueIds.length - deleted.deletedCount } });
        return;
    }

    const status = action === "approve" ? "published" : "rejected";
    // Only jobs still waiting for review change; the rest are reported as skipped.
    const jobs = await Job.find({ _id: { $in: uniqueIds }, ...pendingJobs }).select("_id title recruiter").lean();
    const result = await Job.updateMany({ _id: { $in: jobs.map((job) => job._id) }, ...pendingJobs }, {
        $set: { status, isPublished: status === "published", isDraft: false, rejectionReason: status === "rejected" ? reason.trim() : "" },
        $inc: { __v: 1 },
    });
    await Promise.all(jobs.filter((job) => job.recruiter).map((job) => notifyUser(req.io, {
        recipient: job.recruiter!,
        sender: admin,
        type: "job",
        message: status === "published"
            ? `Your job "${job.title}" was approved and is now live.`
            : `Your job "${job.title}" was not approved. Reason: ${reason.trim()}`,
        link: `/profile/${job.recruiter}/my-jobs?page=1&status=${status}`,
    })));
    if (status === "published") void alertMatchingCandidates(req.io, jobs.map((job) => job._id));
    res.json({ success: true, data: { updated: result.modifiedCount, skipped: uniqueIds.length - result.modifiedCount } });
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
    await notifyUser(req.io, {
        recipient: req.params.id,
        sender: account(req)?._id,
        type: "system",
        message: status === "verified"
            ? "Your recruiter account has been verified."
            : `Your recruiter verification was not approved. Reason: ${reason.trim()}`,
        link: "/recruiter-verification",
    });
    res.json({ success: true });
});

// Legal documents waiting for (or past) review.
router.get("/identity", async (req, res) => {
    const status = ["pending", "verified", "rejected"].includes(String(req.query.status))
        ? String(req.query.status)
        : "pending";
    const users = await User.find({ isDeleted: { $ne: true }, "identityVerification.status": status })
        .select("name email role company createdAt +identityVerification")
        .populate("company", "name")
        .sort({ "identityVerification.submittedAt": 1 })
        .limit(100)
        .lean();
    res.json({
        data: users.map(({ identityVerification, ...user }) => ({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            company: user.company,
            status: identityVerification?.status,
            reason: identityVerification?.reason,
            submittedAt: identityVerification?.submittedAt,
            documents: (identityVerification?.documents ?? []).map((document) => ({
                kind: document.kind,
                label: documentLabels[document.kind],
            })),
        })),
    });
});

// Short-lived links for an admin to open one person's documents.
router.get("/users/:id/identity", async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw customError(400, "Invalid user");
    const user = await User.findById(req.params.id).select("name role +identityVerification").lean();
    if (!user?.identityVerification) throw customError(404, "No documents submitted");
    res.json({
        data: {
            status: user.identityVerification.status,
            documents: (user.identityVerification.documents ?? []).map((document) => ({
                kind: document.kind,
                label: documentLabels[document.kind],
                originalName: document.originalName,
                url: signedDocumentUrl(document as StoredDocument),
            })),
        },
    });
});

router.patch("/users/:id/identity", async (req, res) => {
    const { status, reason } = req.body;
    if (!Types.ObjectId.isValid(req.params.id) || !["verified", "rejected"].includes(status)) {
        throw customError(400, "A valid user and decision are required");
    }
    if (status === "rejected" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) {
        throw customError(400, "Enter a rejection reason of up to 500 characters");
    }
    const reviewed = await User.findById(req.params.id).select("role company email name +identityVerification").lean();

    // Rejecting a trade licence added later only removes the licence: the recruiter
    // keeps their approved ID, company ID card and Verified badge.
    if (status === "rejected" && reviewed?.identityVerification?.status === "pending" && reviewed.identityVerification.licenceOnlyReview) {
        await User.updateOne(
            { _id: req.params.id },
            {
                $pull: { "identityVerification.documents": { kind: "trade-licence" } },
                $set: {
                    "identityVerification.status": "verified",
                    "identityVerification.reason": reason.trim(),
                    "identityVerification.reviewedAt": new Date(),
                    "identityVerification.licenceOnlyReview": false,
                    hasTradeLicence: false,
                },
            }
        );
        await notifyUser(req.io, {
            recipient: req.params.id,
            sender: account(req)?._id,
            type: "system",
            message: `Your trade licence was not approved. Reason: ${reason.trim()}. You can upload it again.`,
            link: "/verify-identity",
        });
        if (reviewed.email) sendDocumentsReviewedEmail(reviewed, { approved: false, reason: reason.trim(), licenceOnly: true });
        res.json({ success: true });
        return;
    }

    const hasTradeLicence = (reviewed?.identityVerification?.documents ?? []).some((document) => document.kind === "trade-licence");
    const result = await User.updateOne(
        { _id: req.params.id, isDeleted: { $ne: true }, "identityVerification.status": "pending" },
        {
            $set: {
                "identityVerification.status": status,
                "identityVerification.reason": status === "rejected" ? reason.trim() : undefined,
                "identityVerification.reviewedAt": new Date(),
                "identityVerification.licenceOnlyReview": false,
                isIdentityVerified: status === "verified",
                hasTradeLicence,
                hasVerifiedBadge: earnsVerifiedBadge(status === "verified"),
            },
        }
    );
    if (!result.matchedCount) throw customError(409, "These documents are no longer waiting for review");
    // An approved trade licence verifies the recruiter's company.
    const companyVerified = status === "verified" && reviewed?.role === "recruiter" && hasTradeLicence && Boolean(reviewed?.company);
    if (companyVerified) await Company.updateOne({ _id: reviewed!.company }, { $set: { hasVerifiedBadge: true } });
    await notifyUser(req.io, {
        recipient: req.params.id,
        sender: account(req)?._id,
        type: "system",
        message: status === "verified"
            ? reviewed?.role === "recruiter"
                ? companyVerified
                    ? "Your documents have been approved. You and your company now show the Verified badge."
                    : "Your documents have been approved and you now show the Verified badge. Add your company's trade licence to verify your company too."
                : "Your documents have been approved. Your account is now verified."
            : `Your documents were not approved. Reason: ${reason.trim()}. Please upload them again.`,
        link: "/verify-identity",
    });
    if (reviewed?.email) {
        sendDocumentsReviewedEmail(reviewed, {
            approved: status === "verified",
            reason: status === "rejected" ? reason.trim() : undefined,
            companyVerified,
        });
    }
    res.json({ success: true });
});

export default router;