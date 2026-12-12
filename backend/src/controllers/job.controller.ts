import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { IUserDocument } from "../models/model-types/userTypes";
import { flushApplicationUpdates } from "../services/applicationUpdates";
import { notifyAdmins, notifyUser } from "../services/notify";
import { MatchJob, MatchProfile, scoreJob } from "../services/jobScore";
import Company from "../models/company.model";
import Job from "../models/job.model";
import JobCategory from "../models/jobCategory.model";
import Skill from "../models/skill.model";
import { resolveNamedRefs } from "../services/jobTaxonomy";
import Notification from "../models/notification.model";
import User from "../models/user.model";
import customError from "../utils/customError";
import { jobReviewStatus, openJobFilter, publishedJobFilter } from "../utils/jobVisibility";
import { hasApprovedDocuments, hasSubmittedDocuments } from "../services/identityDocuments";
import { signedResumeUrl } from "../services/resumeFiles";
import { sendApplicationReceivedEmail } from "../services/accountEmails";
import { postApprovalMessage } from "../services/chatRules";
import { getPagination } from "../utils/pagination";

// "fulltime", "Full-time" and "full time" are the same job type: compare
// values without case or separators.
const spellingKey = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, "");

const looseMatch = (value: unknown) => {
    const letters = [...spellingKey(String(value))].map((ch) =>
        ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    return { $regex: `^${letters.join("[\\s_-]*")}$`, $options: "i" };
};

// Merge counts of different spellings, keeping the hyphenated one as the value.
const mergeSpellings = (rows: { _id: unknown; count: number }[]) => {
    const merged = new Map<string, { value: string; count: number }>();
    for (const row of rows) {
        const value = String(row._id).trim().toLowerCase();
        const key = spellingKey(value);
        const entry = merged.get(key);
        if (!entry) merged.set(key, { value, count: row.count });
        else {
            entry.count += row.count;
            if (value.includes("-") && !entry.value.includes("-")) entry.value = value;
        }
    }
    return [...merged.values()].sort((a, b) => b.count - a.count);
};

// Options for the search dropdowns: only the job types, experience levels and
// categories that published jobs actually use, each with a job count.
export const getJobFilterOptions = async (
    _req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const countBy = (field: string) =>
            Job.aggregate<{ _id: unknown; count: number }>([
                { $match: openJobFilter() },
                { $unwind: `$${field}` },
                { $match: { [field]: { $nin: [null, ""] } } },
                { $group: { _id: `$${field}`, count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
            ]);

        const [rawJobTypes, experienceLevels, categoryCounts, rawEmploymentModes] = await Promise.all([
            countBy("jobType"),
            countBy("experienceLevel"),
            countBy("jobCategory"),
            countBy("employmentMode"),
        ]);

        const categories = await JobCategory.find({
            _id: { $in: categoryCounts.map((c) => c._id) },
        })
            .select("name")
            .lean();
        const categoryNames = new Map(
            categories.map((c) => [String(c._id), String(c.name ?? "")])
        );

        res.status(200).json({
            success: true,
            data: {
                jobTypes: mergeSpellings(rawJobTypes),
                employmentModes: mergeSpellings(rawEmploymentModes),
                experienceLevels: experienceLevels.map((l) => ({
                    value: String(l._id),
                    count: l.count,
                })),
                categories: categoryCounts
                    .filter((c) => categoryNames.get(String(c._id)))
                    .map((c) => ({
                        value: String(c._id),
                        label: categoryNames.get(String(c._id)),
                        count: c.count,
                    })),
            },
        });
    } catch (error) {
        next(error);
    }
};

interface AuthenticatedRecruiter {
    _id: Types.ObjectId | string;
    role?: string;
    company?: Types.ObjectId | string;
}

async function jobsWithScoringFields(jobs: object[]) {
    return await Job.populate(jobs.map((job) => ({ ...job })), [
        { path: "skillsRequired", select: "name" },
        { path: "jobCategory", select: "name" },
    ]) as unknown as MatchJob[];
}

async function jobResults(jobs: ReadonlyArray<{ toObject: () => object }>, request: Request, alreadyPopulated = false) {
    const account = request.user as IUserDocument | undefined;
    const results = jobs.map((job) => job.toObject());
    if (account?.role !== "candidate") return results;

    // Populate separate copies for scoring so public response fields keep their existing format.
    const scoringJobs = alreadyPopulated ? results as MatchJob[] : await jobsWithScoringFields(results);
    return results.map((job, index) => ({ ...job, ...scoreJob(account, scoringJobs[index]) }));
}

type RankedApplicant = {
    _id: Types.ObjectId;
    candidateId?: { _id: Types.ObjectId } | Types.ObjectId | null;
    user?: string;
    dateApplied?: Date;
};

type RecruiterJob = { _id: Types.ObjectId; applicants?: RankedApplicant[]; status?: string; isDraft?: boolean };

async function rankJobApplicants(jobs: RecruiterJob[]) {
    const candidateIds = new Set<string>();
    const legacyJobs = new Set<Types.ObjectId>();
    for (const job of jobs) {
        for (const applicant of job.applicants ?? []) {
            if (applicant.candidateId) candidateIds.add(String(applicant.candidateId._id));
            else legacyJobs.add(job._id);
        }
    }

    if (!candidateIds.size && !legacyJobs.size) return jobs;
    const [profiles, scoringJobs] = await Promise.all([
        User.find({
            role: "candidate",
            isDeleted: { $ne: true },
            $or: [
                { _id: { $in: [...candidateIds] } },
                { "appliedJobs.jobId": { $in: [...legacyJobs] } },
            ],
        }).select("name skills experience location bio about educations jobPreferences appliedJobs").lean(),
        jobsWithScoringFields(jobs),
    ]);
    const profilesById = new Map(profiles.map((profile) => [String(profile._id), profile]));
    const profilesByJob = new Map<string, typeof profiles>();
    for (const profile of profiles) {
        for (const application of profile.appliedJobs ?? []) {
            const jobId = String(application.jobId);
            const entries = profilesByJob.get(jobId) ?? [];
            entries.push(profile);
            profilesByJob.set(jobId, entries);
        }
    }

    return jobs.map((job, index) => ({
        ...job,
        applicants: (job.applicants ?? []).map((applicant) => {
            const legacyProfiles = !applicant.candidateId && applicant.user
                ? (profilesByJob.get(String(job._id)) ?? []).filter((profile) =>
                    profile.name === applicant.user || String(profile._id) === applicant.user)
                : [];
            const profile = applicant.candidateId
                ? profilesById.get(String(applicant.candidateId._id))
                : legacyProfiles.length === 1 ? legacyProfiles[0] : undefined;
            const breakdown = scoreJob(profile ?? {}, scoringJobs[index]);
            return { ...applicant, ...breakdown, matchPercent: profile ? breakdown.matchPercent : null };
        }).sort((a, b) =>
            (b.matchPercent ?? -1) - (a.matchPercent ?? -1) ||
            (a.dateApplied?.getTime() ?? 0) - (b.dateApplied?.getTime() ?? 0) ||
            String(a._id).localeCompare(String(b._id))
        ),
    }));
}

export const createJobController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as AuthenticatedRecruiter | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "recruiter") {
            return next(customError(403, "Only recruiter accounts can post jobs"));
        }

        const {
            title,
            description,
            jobType,
            employmentMode,
            location,
            salaryRange,
            experienceLevel,
            company,
            skillsRequired,
            jobCategory,
            deadline,
            isDraft,
            tags,
        } = req.body;
        const draft = isDraft !== false;
        // Drafts are fine, but a job can't go out for review until legal documents are submitted.
        if (!draft && !(await hasSubmittedDocuments(authUser._id))) {
            return next(customError(403, "Upload your NID, passport or driving licence before posting jobs. Go to Identity verification in your account menu."));
        }
        const jobTitle = typeof title === "string" ? title.trim() : "";
        const descriptionText = typeof description === "string"
            ? description.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").trim()
            : "";
        if (!jobTitle) return next(customError(400, "Job title is required"));

        if (!draft) {
            const requiredMissing =
                !descriptionText ||
                !jobType || !employmentMode || !location?.trim?.() || !company ||
                !Array.isArray(skillsRequired) || skillsRequired.length === 0 ||
                !Array.isArray(jobCategory) || jobCategory.length === 0 || !deadline;
            if (requiredMissing) {
                return next(customError(400, "Add the job details, company, skills, category, and application deadline before submitting for review"));
            }
            const deadlineDate = new Date(deadline);
            if (Number.isNaN(deadlineDate.getTime()) || deadlineDate.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0)) {
                return next(customError(400, "Application deadline must be today or later"));
            }
        } else if (deadline && Number.isNaN(new Date(deadline).getTime())) {
            return next(customError(400, "Enter a valid application deadline"));
        }

        if (company) {
            if (!Types.ObjectId.isValid(company)) return next(customError(400, "Invalid company"));
            const linkedCompanyId = authUser.company?.toString();
            if (!linkedCompanyId || linkedCompanyId !== String(company)) {
                return next(customError(403, "Jobs can only be posted for the company linked to your recruiter account"));
            }
            if (!(await Company.exists({ _id: company }))) return next(customError(404, "Company not found"));
        }

        const minSalary = salaryRange?.min == null || salaryRange.min === "" ? 0 : Number(salaryRange.min);
        const maxSalary = salaryRange?.max == null || salaryRange.max === "" ? 0 : Number(salaryRange.max);
        if (!Number.isFinite(minSalary) || !Number.isFinite(maxSalary) || minSalary < 0 || maxSalary < 0 || (minSalary > 0 && maxSalary > 0 && minSalary > maxSalary)) {
            return next(customError(400, "Enter a valid salary range"));
        }
        const salaryCurrency = salaryRange?.currency ?? "BDT";
        if (!["BDT", "USD"].includes(salaryCurrency)) {
            return next(customError(400, "Choose Taka (BDT) or Dollar (USD) for the salary"));
        }

        // Listed options arrive as ids; ones the recruiter typed arrive as names.
        const skillIds = await resolveNamedRefs(Skill as never, skillsRequired, "Skill");
        const categoryIds = await resolveNamedRefs(JobCategory as never, jobCategory, "Category");

        const newJob = new Job({
            title: jobTitle,
            description: typeof description === "string" ? description.trim() : "",
            jobType: jobType || "full-time",
            employmentMode: employmentMode || "Remote",
            location: typeof location === "string" ? location.trim() : "",
            salaryRange: { min: minSalary, max: maxSalary, currency: salaryCurrency },
            experienceLevel: experienceLevel || "entry",
            recruiter: authUser._id,
            company: company || undefined,
            skillsRequired: skillIds,
            jobCategory: categoryIds,
            deadline: deadline ? new Date(deadline) : undefined,
            isActive: true,
            isFeatured: false,
            status: draft ? "draft" : "pending",
            isPublished: false,
            tags: Array.isArray(tags) ? tags.filter((tag: unknown) => typeof tag === "string").map((tag: string) => tag.trim()).filter(Boolean) : [],
            isDraft: draft,
        });

        await newJob.save();
        if (!draft) {
            await notifyAdmins(req.io, {
                sender: authUser._id,
                type: "job",
                message: `New job "${jobTitle}" is waiting for review.`,
                link: "/admin",
            });
        }

        res.status(201).json({
            success: true,
            message: draft ? "Draft saved" : "Job submitted for review",
            data: newJob,
        });
    } catch (err) {
        next(err);
    }
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Live search suggestions: distinct job titles or locations of open jobs that
// contain what the user has typed so far.
export const getJobSuggestions = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const query = String(req.query.q ?? "").trim().slice(0, 60);
        const field = req.query.field === "location" ? "location" : "title";
        if (query.length < 2) {
            return res.status(200).json({ success: true, data: [] });
        }

        const rows = await Job.aggregate<{ _id: string; value: string; count: number }>([
            { $match: { ...openJobFilter(), [field]: { $regex: escapeRegex(query), $options: "i" } } },
            // Group case-insensitively ("Sylhet" and "sylhet" are one place) and show the most common spelling.
            { $project: { value: { $trim: { input: `$${field}` } } } },
            { $match: { value: { $nin: [null, ""] } } },
            { $group: { _id: { value: "$value", key: { $toLower: "$value" } }, count: { $sum: 1 } } },
            { $sort: { count: -1, "_id.value": 1 } },
            { $group: { _id: "$_id.key", value: { $first: "$_id.value" }, count: { $sum: "$count" } } },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 8 },
        ]);

        res.status(200).json({
            success: true,
            data: rows.map((row) => ({ value: row.value, count: row.count })),
        });
    } catch (err) {
        next(err);
    }
};

export const getAllJobsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { page, limit, skip } = getPagination(req.query, 10);

        const filter: any = openJobFilter();

        if (req.query.title) {
            filter.$or = [
                { title: { $regex: escapeRegex(String(req.query.title)), $options: "i" } },
                { description: { $regex: escapeRegex(String(req.query.title)), $options: "i" } },
            ];
        }

        if (req.query.location) {
            filter.location = { $regex: escapeRegex(String(req.query.location)), $options: "i" };
        }

        if (req.query.jobCategory) {
            filter.jobCategory = req.query.jobCategory;
        }

        if (req.query.jobType) {
            filter.jobType = looseMatch(req.query.jobType);
        }

        if (req.query.experienceLevel) {
            filter.experienceLevel = req.query.experienceLevel;
        }

        if (req.query.employmentMode) {
            filter.employmentMode = looseMatch(req.query.employmentMode);
        }

        const [jobs, total] = await Promise.all([
            Job.find(filter).select("-applicants").skip(skip).limit(limit).sort({ createdAt: -1 }),
            Job.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            message: "Jobs fetched successfully",
            data: await jobResults(jobs, req),
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (err) {
        next(err);
    }
};

export const getJobByIdController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { id } = req.params;

        if (!id) {
            return next(customError(400, "Job ID is required"));
        }

        const job = await Job.findOneAndUpdate(
            { _id: id, ...publishedJobFilter },
            { $inc: { views: 1 } },
            { new: true }
        ).select("-applicants -bookmarkedBy");

        if (!job) {
            return next(customError(404, "Job not found"));
        }

        // Candidates see a badge when the recruiter's legal documents are approved.
        const [recruiter, [named]] = await Promise.all([
            job.recruiter ? User.findById(job.recruiter).select("hasVerifiedBadge").lean() : null,
            // Skill and category names for the tag chips on the job page.
            jobsWithScoringFields([job.toObject()]),
        ]);
        const names = (items: unknown) => (Array.isArray(items) ? items : [])
            .map((item) => (typeof item === "object" && item && "name" in item ? String((item as { name?: unknown }).name ?? "") : ""))
            .filter(Boolean);

        res.status(200).json({
            success: true,
            message: "Job fetched successfully",
            data: {
                ...(await jobResults([job], req))[0],
                recruiterVerified: Boolean(recruiter?.hasVerifiedBadge),
                skillNames: names(named?.skillsRequired),
                categoryNames: names(named?.jobCategory),
            },
        });
    } catch (err) {
        next(err);
    }
};

export const getFeaturedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { page, limit, skip } = getPagination(req.query, 10);

        const [jobs, total] = await Promise.all([
            Job.find({ ...openJobFilter(), isFeatured: true }).select("-applicants").sort({ createdAt: -1 }).skip(skip).limit(limit),
            Job.countDocuments({ ...openJobFilter(), isFeatured: true }),
        ]);

        res.status(200).json({
            success: true,
            message: "Featured Jobs Fetch Successfully",
            data: await jobResults(jobs, req),
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (err) {
        next(err);
    }
};

export const getRecruiterJobsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { recruiterId } = req.params;

        if (!recruiterId) {
            return next(customError(400, "Recruiter ID is required"));
        }
        const authUser = req.user as unknown as AuthenticatedRecruiter | undefined;
        if (!authUser?._id || String(authUser._id) !== recruiterId) {
            return next(customError(403, "You can only view your own hiring activity"));
        }
        if (authUser.role !== "recruiter") {
            return next(customError(403, "Recruiter account required"));
        }

        const { page, limit, skip } = getPagination(req.query, 10);

        const filter: any = { recruiter: recruiterId };
        const status = req.query.status;
        if (status === "draft" || status === "pending") {
            filter.$and = [{ $or: [
                { status },
                { status: { $exists: false }, isDraft: status === "draft" ? true : { $ne: true } },
            ] }];
        } else if (status === "published" || status === "rejected") {
            filter.status = status;
        }

        if (req.query.title) {
            filter.$or = [
                { title: { $regex: escapeRegex(String(req.query.title)), $options: "i" } },
                { description: { $regex: escapeRegex(String(req.query.title)), $options: "i" } },
            ];
        }
        if (req.query.location) {
            filter.location = { $regex: escapeRegex(String(req.query.location)), $options: "i" };
        }
        if (req.query.jobCategory) {
            filter.jobCategory = req.query.jobCategory;
        }
        if (req.query.jobType) {
            filter.jobType = looseMatch(req.query.jobType);
        }
        if (req.query.experienceLevel) {
            filter.experienceLevel = req.query.experienceLevel;
        }

        const [jobs, total] = await Promise.all([
            Job.find(filter)
                .populate("recruiter", "name email")
                .populate("applicants.candidateId", "name email phone location profilePicture skills")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean<RecruiterJob[]>(),
            Job.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            message: "Recruiter jobs fetched successfully",
            data: (await rankJobApplicants(jobs)).map((job) => ({ ...job, status: jobReviewStatus(job) })),
            pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
        });
    } catch (err) {
        next(err);
    }
};

export const getRecruiterJobForEdit: import("express").RequestHandler = async (req, res) => {
    const user = req.user as AuthenticatedRecruiter | undefined;
    if (user?.role !== "recruiter") throw customError(403, "Recruiter account required");
    if (!Types.ObjectId.isValid(String(req.params.id))) throw customError(400, "Invalid job ID");
    const job = await Job.findOne({ _id: req.params.id, recruiter: user._id }).select("-applicants -bookmarkedBy");
    if (!job) throw customError(404, "Job not found");
    res.json({ success: true, data: { ...job.toObject(), status: jobReviewStatus(job) } });
};

export const updateJobController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { id } = req.params;
        const authUser = req.user as unknown as AuthenticatedRecruiter | undefined;

        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "recruiter") return next(customError(403, "Only recruiter accounts can update jobs"));

        if (!id) {
            return next(customError(400, "Job ID is required"));
        }

        const existingJob = await Job.findById(id);

        if (!existingJob) {
            return next(customError(404, "Job not found"));
        }

        if (existingJob.recruiter?.toString() !== authUser._id.toString()) {
            return next(
                customError(403, "You are not authorized to update this job")
            );
        }

        const updatableFields = [
            "title",
            "description",
            "jobType",
            "employmentMode",
            "location",
            "salaryRange",
            "experienceLevel",
            "company",
            "skillsRequired",
            "jobCategory",
            "openings",
            "deadline",
            "isActive",
            "isDraft",
            "tags",
        ];

        // Build update object from req.body
        const updates: any = {};
        for (const field of updatableFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }
        if (updates.company === "") delete updates.company;
        if (updates.skillsRequired !== undefined) updates.skillsRequired = await resolveNamedRefs(Skill as never, updates.skillsRequired, "Skill");
        if (updates.jobCategory !== undefined) updates.jobCategory = await resolveNamedRefs(JobCategory as never, updates.jobCategory, "Category");
        if (updates.deadline === "") delete updates.deadline;

        const nextIsDraft = updates.isDraft === undefined
            ? jobReviewStatus(existingJob) === "draft"
            : updates.isDraft === true;
        if (jobReviewStatus(existingJob) === "draft" && !nextIsDraft && !(await hasSubmittedDocuments(authUser._id))) {
            return next(customError(403, "Upload your NID, passport or driving licence before posting jobs. Go to Identity verification in your account menu."));
        }
        const nextCompanyId = updates.company ?? existingJob.company;
        if (nextCompanyId) {
            if (!Types.ObjectId.isValid(nextCompanyId)) return next(customError(400, "Invalid company"));
            if (authUser.company?.toString() !== String(nextCompanyId)) {
                return next(customError(403, "Jobs can only be posted for the company linked to your recruiter account"));
            }
            if (!(await Company.exists({ _id: nextCompanyId }))) return next(customError(404, "Company not found"));
        }

        const candidate = { ...existingJob.toObject(), ...updates };
        if (!nextIsDraft) {
            const descriptionText = typeof candidate.description === "string"
                ? candidate.description.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").trim()
                : "";
            if (!candidate.title?.trim() || !descriptionText || !candidate.jobType || !candidate.employmentMode || !candidate.location?.trim() || !candidate.company || !candidate.skillsRequired?.length || !candidate.jobCategory?.length || !candidate.deadline) {
                return next(customError(400, "Complete the required job details before submitting for review"));
            }
            const deadlineDate = new Date(candidate.deadline);
            if (Number.isNaN(deadlineDate.getTime()) || deadlineDate.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0)) {
                return next(customError(400, "Application deadline must be today or later"));
            }
        }

        if (updates.salaryRange) {
            const min = Number(updates.salaryRange.min ?? 0);
            const max = Number(updates.salaryRange.max ?? 0);
            if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0 || (min > 0 && max > 0 && min > max)) {
                return next(customError(400, "Enter a valid salary range"));
            }
            const currency = updates.salaryRange.currency ?? (existingJob.salaryRange as { currency?: string } | undefined)?.currency ?? "BDT";
            if (!["BDT", "USD"].includes(currency)) {
                return next(customError(400, "Choose Taka (BDT) or Dollar (USD) for the salary"));
            }
            updates.salaryRange = { min, max, currency };
        }
        Object.assign(existingJob, updates, {
            status: nextIsDraft ? "draft" : "pending",
            isDraft: nextIsDraft,
            isPublished: false,
            rejectionReason: "",
        });
        try {
            await existingJob.save();
        } catch (error) {
            if ((error as Error).name === "VersionError") {
                return next(customError(409, "This job changed. Reload it before editing."));
            }
            throw error;
        }
        if (!nextIsDraft) {
            await notifyAdmins(req.io, {
                sender: existingJob.recruiter ?? undefined,
                type: "job",
                message: `Job "${existingJob.title}" was updated and is waiting for review.`,
                link: "/admin",
            });
        }

        res.status(200).json({
            success: true,
            message: "Job updated successfully",
            data: existingJob,
        });
    } catch (err) {
        next(err);
    }
};

export const deleteJobController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { id } = req.params;
        const authUser = req.user as { _id?: string };

        if (!id) return next(customError(400, "Job ID is required"));

        const job = await Job.findById(id);
        if (!job) return next(customError(404, "Job not found"));

        if (
            authUser &&
            job.recruiter?.toString() !== authUser._id?.toString()
        ) {
            return next(customError(403, "Not authorized to delete this job"));
        }

        const deleted = await Job.deleteOne({ _id: job._id, "applicationUpdates.0": { $exists: false } });
        if (!deleted.deletedCount) {
            return next(customError(409, "This job has candidate updates awaiting delivery. Try again shortly."));
        }

        res.status(200).json({
            success: true,
            message: "Job deleted successfully",
        });
    } catch (err) {
        next(err);
    }
};

/**
 * Toggle bookmark (add/remove)
 * Uses MongoDB atomic updates instead of push
 */
export const toggleBookmarkController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };
        const { jobId } = req.params;

        if (!authUser || !authUser._id) {
            return next(customError(401, "Unauthorized"));
        }

        if (!jobId) {
            return next(customError(400, "Job ID is required"));
        }

        const user = await User.findById(authUser._id);
        if (!user) {
            return next(customError(404, "User not found"));
        }

        const alreadyBookmarked = (user.savedJobs ?? []).some(
            (item) => item.jobId?.toString() === jobId
        );

        // Saving needs a live job; removing must still work after a job closes.
        if (!alreadyBookmarked) {
            const job = await Job.exists({ _id: jobId, ...publishedJobFilter });
            if (!job) {
                return next(customError(404, "This job is no longer available"));
            }
        }

        if (alreadyBookmarked) {
            await Promise.all([
                User.updateOne(
                    { _id: authUser._id },
                    { $pull: { savedJobs: { jobId } } }
                ),
                Job.updateOne(
                    { _id: jobId },
                    { $pull: { bookmarkedBy: authUser._id } }
                ),
            ]);

            return res.status(200).json({
                success: true,
                message: "Job removed from bookmarks",
                data: { jobId, isBookmarked: false },
            });
        } else {
            await Promise.all([
                User.updateOne(
                    { _id: authUser._id },
                    { $push: { savedJobs: { jobId } } }
                ),
                Job.updateOne(
                    { _id: jobId },
                    { $push: { bookmarkedBy: authUser._id } }
                ),
            ]);

            return res.status(200).json({
                success: true,
                message: "Job added to bookmarks",
                data: { jobId, isBookmarked: true },
            });
        }
    } catch (err) {
        next(err);
    }
};

/**
 * Get all bookmarked jobs for a user
 */
export const getBookmarkedJobsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id: string };

        if (!authUser || !authUser._id) {
            return next(customError(401, "Unauthorized"));
        }

        const user = await User.findById(authUser._id).populate({
            path: "savedJobs.jobId",
            match: publishedJobFilter,
            select: "-applicants -bookmarkedBy",
            populate: [{ path: "company skillsRequired jobCategory" }, { path: "recruiter", select: "name" }],
        });

        if (!user) {
            return next(customError(404, "User not found"));
        }

        const savedJobs = (user.savedJobs ?? []).flatMap(({ jobId }) =>
            jobId ? [jobId as unknown as { toObject: () => object }] : []
        );

        res.status(200).json({
            success: true,
            message: "Bookmarked jobs fetched successfully",
            data: await jobResults(savedJobs, req, true),
        });
    } catch (err) {
        next(err);
    }
};

interface CustomRequest extends Request {
    io?: any;
}

const applicationStatuses = ["applied", "reviewing", "shortlisted", "interview", "offered", "hired", "rejected"] as const;
type ApplicationStatus = (typeof applicationStatuses)[number];

export const getMyApplicationsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as {
            _id: Types.ObjectId | string;
            name?: string;
            role?: string;
            appliedJobs?: { jobId: Types.ObjectId | string; dateApplied?: Date }[];
        } | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "candidate") return next(customError(403, "Candidate account required"));

        const savedApplications = authUser.appliedJobs ?? [];
        const jobIds = savedApplications.map((application) => application.jobId);
        const jobs = await Job.find({ _id: { $in: jobIds } })
            .select("title location company status isPublished isDraft isActive applicants")
            .populate("company", "name logo industry")
            .sort({ updatedAt: -1 });
        const candidateId = String(authUser._id);
        const applications = jobs.map((job) => {
            const applicant = job.applicants.find((item: any) =>
                item.candidateId && String(item.candidateId) === candidateId
            ) as any;
            const legacyApplication = savedApplications.find(
                (application) => String(application.jobId) === String(job._id)
            );
            const applicantData = applicant?.toObject ? applicant.toObject() : applicant;
            const listingAvailable = job.status === "published" && job.isPublished === true &&
                job.isDraft !== true && job.isActive === true;
            return {
                _id: job._id,
                title: listingAvailable ? job.title : applicantData?.jobTitle ?? "Job listing unavailable",
                listingAvailable,
                ...(listingAvailable ? { location: job.location, company: job.company } : {}),
                application: {
                    ...(applicantData ?? {}),
                    status: applicantData?.status ?? "applied",
                    statusNote: applicantData?.statusNote ?? "",
                    statusHistory: applicantData?.statusHistory?.length
                        ? applicantData.statusHistory
                        : [{ status: applicantData?.status ?? "applied", note: applicantData?.statusNote || (applicantData?.status === "applied" ? "Application submitted" : ""), changedAt: applicantData?.dateApplied ?? legacyApplication?.dateApplied }],
                    dateApplied: applicantData?.dateApplied ?? legacyApplication?.dateApplied,
                },
            };
        });

        res.status(200).json({ success: true, message: "Applications fetched successfully", data: applications });
    } catch (err) {
        next(err);
    }
};

export const updateApplicationStatusController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as { _id: Types.ObjectId | string; role?: string; name?: string } | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "recruiter") return next(customError(403, "Only recruiters can update application status"));

        const { jobId, applicationId } = req.params;
        const { status, note = "" } = req.body as { status?: ApplicationStatus; note?: string };
        if (!applicationStatuses.includes(status as ApplicationStatus) || status === "applied") {
            return next(customError(400, "Select a valid next application stage"));
        }
        if (typeof note !== "string" || note.length > 500) {
            return next(customError(400, "Candidate update must be 500 characters or fewer"));
        }

        const job = await Job.findById(jobId).select("+applicationUpdates");
        if (!job) return next(customError(404, "Job not found"));
        if (String(job.recruiter) !== String(authUser._id)) {
            return next(customError(403, "You can only manage applicants for your own jobs"));
        }
        const applicants = job.applicants as any[];
        const applicant = applicants.find((item) => String(item._id) === String(applicationId));
        if (!applicant) return next(customError(404, "Application not found"));
        if (!applicant.candidateId) {
            let matchingCandidates = await User.find({
                "appliedJobs.jobId": job._id,
                role: "candidate",
            }).select("_id").limit(2);
            if (matchingCandidates.length !== 1) {
                matchingCandidates = await User.find({
                    name: applicant.user,
                    "appliedJobs.jobId": job._id,
                    role: "candidate",
                }).select("_id").limit(2);
            }
            if (matchingCandidates.length !== 1) {
                return next(customError(409, "This older application cannot be matched to a candidate account safely"));
            }
            applicant.candidateId = matchingCandidates[0]._id;
        }

        if (applicant.status !== status) {
            const trimmedNote = note.trim();
            applicant.status = status;
            applicant.statusNote = trimmedNote;
            applicant.statusHistory.push({ status, note: trimmedNote, changedAt: new Date(), changedBy: authUser._id });
            job.applicationUpdates.push({
                candidate: applicant.candidateId,
                sender: authUser._id,
                title: job.title,
                status,
                note: trimmedNote,
            });
            try {
                await job.save();
            } catch (error) {
                if ((error as Error).name === "VersionError") {
                    return next(customError(409, "The application changed. Reload it before updating the stage."));
                }
                throw error;
            }
            void flushApplicationUpdates(req.io);
            if (status === "hired") {
                // Automated inbox note for the candidate; they can reply once the recruiter writes.
                void postApprovalMessage({
                    io: req.io,
                    jobId: job._id,
                    jobTitle: String(job.title),
                    applicationId: applicant._id,
                    recruiterId: authUser._id,
                    candidateId: applicant.candidateId,
                }).catch((error) => console.error("Approval message could not be posted:", error));
            }
        }

        await job.populate("applicants.candidateId", "name email phone location profilePicture skills");
        const updatedApplicant = (job.applicants as any[]).find((item) => String(item._id) === String(applicationId));

        res.status(200).json({
            success: true,
            message: "Application stage updated",
            data: updatedApplicant,
        });
    } catch (err) {
        next(err);
    }
};

export const applyJobController = async (
    req: CustomRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as {
            _id: string | Types.ObjectId;
            name?: string;
            role?: string;
            appliedJobs?: { jobId: string | Types.ObjectId }[];
        } | undefined;
        const { jobId } = req.params;
        const { resume, coverLetter } = req.body;

        if (!authUser || !authUser._id) {
            return next(customError(401, "Unauthorized"));
        }
        if (authUser.role !== "candidate") {
            return next(customError(403, "Only candidate accounts can apply for jobs"));
        }
        if (!(await hasApprovedDocuments(authUser._id))) {
            const submitted = await hasSubmittedDocuments(authUser._id);
            return next(customError(403, submitted
                ? "Your documents are waiting for admin approval. You can apply once they're approved."
                : "Upload your NID, passport or driving licence before applying. Go to Identity verification in your account menu."));
        }

        if (!jobId) {
            return next(customError(400, "Job ID is required"));
        }

        const job = await Job.findOne({ _id: jobId, ...publishedJobFilter }).populate(
            "recruiter",
            "_id name email"
        );
        if (!job) {
            return next(customError(404, "Job not found"));
        }
        if (!job.isActive || (job.deadline && new Date(String(job.deadline)).getTime() < Date.now())) {
            return next(customError(400, "This job is no longer accepting applications"));
        }
        if (typeof resume !== "string" || !resume.trim()) {
            return next(customError(400, "A resume is required to apply"));
        }
        try {
            const resumeUrl = new URL(resume);
            if (resumeUrl.protocol !== "https:") throw new Error("Invalid resume URL");
        } catch {
            return next(customError(400, "Upload a valid resume before applying"));
        }
        if (coverLetter != null && (typeof coverLetter !== "string" || coverLetter.length > 5000)) {
            return next(customError(400, "Cover letter must be 5,000 characters or fewer"));
        }
        const recruiter = job.recruiter as {
            _id: string;
            name?: string;
            email?: string;
        };
        if (!recruiter || !recruiter._id) {
            return next(customError(400, "Job recruiter not found"));
        }

        const alreadyApplied =
            authUser.appliedJobs?.some((application) => String(application.jobId) === String(job._id)) ||
            job.applicants.some((a: any) => String(a.candidateId) === String(authUser._id));

        if (alreadyApplied) {
            return next(
                customError(400, "You have already applied for this job")
            );
        }

        const applicationDate = new Date();
        const reservedApplication = await User.updateOne(
            { _id: authUser._id, "appliedJobs.jobId": { $ne: job._id } },
            { $push: { appliedJobs: { jobId: job._id, dateApplied: applicationDate } } }
        );
        if (!reservedApplication.matchedCount) {
            return next(customError(400, "You have already applied for this job"));
        }

        job.applicants.push({
            candidateId: authUser._id,
            user: authUser.name || "Candidate",
            jobTitle: job.title,
            resume: resume.trim(),
            coverLetter: typeof coverLetter === "string" ? coverLetter.trim() : "",
            dateApplied: applicationDate,
            statusHistory: [{ status: "applied", note: "Application submitted", changedAt: applicationDate, changedBy: authUser._id }],
        });
        try {
            await job.save();
        } catch (saveError) {
            await User.updateOne(
                { _id: authUser._id },
                { $pull: { appliedJobs: { jobId: job._id } } }
            );
            throw saveError;
        }
        await notifyUser(req.io, {
            sender: authUser._id,
            recipient: recruiter._id,
            message: `New application received for "${job.title}"`,
            type: "application",
            link: `/profile/${recruiter._id}/my-jobs?page=1`,
        });
        const applicantAccount = await User.findById(authUser._id).select("email name").lean();
        if (applicantAccount?.email) {
            const company = job.company ? await Company.findById(job.company).select("name").lean() : null;
            sendApplicationReceivedEmail(
                { email: String(applicantAccount.email), name: applicantAccount.name ? String(applicantAccount.name) : undefined, _id: authUser._id },
                { title: String(job.title), companyName: company?.name ? String(company.name) : undefined }
            );
        }

        res.status(200).json({
            success: true,
            message: "Job applied successfully",
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Best-matching candidates for one of the recruiter's jobs, from everyone who is
 * open to work (not only people who applied), ranked by the same match score.
 */
export const getTopCandidatesController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as AuthenticatedRecruiter | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "recruiter") return next(customError(403, "Recruiter account required"));
        const { jobId } = req.params;
        if (!Types.ObjectId.isValid(String(jobId))) return next(customError(400, "Invalid job"));

        const job = await Job.findOne({ _id: jobId, recruiter: authUser._id }).select("-bookmarkedBy").lean();
        if (!job) return next(customError(404, "Job not found"));
        const [scoringJob] = await jobsWithScoringFields([job]);
        const appliedIds = new Set((job.applicants ?? []).map((applicant: { candidateId?: unknown }) => String(applicant.candidateId)));

        const candidates = await User.find({
            role: "candidate",
            isAvailableForHire: true,
            isVerified: true,
            isBlocked: { $ne: true },
            isDeleted: { $ne: true },
        })
            .select("name profilePicture skills experience location bio about educations jobPreferences isIdentityVerified hasVerifiedBadge")
            .limit(500)
            .lean();

        const ranked = candidates
            .map((candidate) => {
                const match = scoreJob(candidate as unknown as MatchProfile, scoringJob);
                return {
                    _id: candidate._id,
                    name: candidate.name,
                    profilePicture: candidate.profilePicture,
                    location: candidate.location,
                    experience: candidate.experience,
                    isIdentityVerified: Boolean(candidate.hasVerifiedBadge ?? candidate.isIdentityVerified),
                    hasApplied: appliedIds.has(String(candidate._id)),
                    ...match,
                };
            })
            .filter((candidate) => candidate.matchPercent >= 30)
            .sort((a, b) => b.matchPercent - a.matchPercent)
            .slice(0, 10);

        res.status(200).json({ success: true, data: ranked });
    } catch (err) {
        next(err);
    }
};


/** A recruiter invites a well-matched candidate to apply (one invitation per job). */
export const inviteCandidateController = async (
    req: Request & { io?: any },
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as unknown as AuthenticatedRecruiter & { name?: string } | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "recruiter") return next(customError(403, "Recruiter account required"));
        const { jobId, candidateId } = req.params;
        if (!Types.ObjectId.isValid(String(jobId)) || !Types.ObjectId.isValid(String(candidateId))) {
            return next(customError(400, "Invalid job or candidate"));
        }
        const [job, candidate] = await Promise.all([
            Job.findOne({ _id: jobId, recruiter: authUser._id, ...publishedJobFilter }).select("title").lean(),
            User.findOne({ _id: candidateId, role: "candidate", isDeleted: { $ne: true }, isBlocked: { $ne: true } }).select("_id").lean(),
        ]);
        if (!job) return next(customError(404, "Only your published jobs can be shared"));
        if (!candidate) return next(customError(404, "Candidate not found"));

        const link = `/job/${jobId}`;
        if (await Notification.exists({ recipient: candidateId, sender: authUser._id, link })) {
            return next(customError(409, "You already invited this candidate to this job"));
        }
        await notifyUser(req.io, {
            recipient: candidateId,
            sender: authUser._id,
            type: "job",
            message: `${authUser.name || "A recruiter"} thinks you'd be a great fit for "${job.title}" and invited you to apply.`,
            link,
        });
        res.status(200).json({ success: true, message: "Invitation sent" });
    } catch (err) {
        next(err);
    }
};

/** Opens an applicant's resume for the job's recruiter, an admin, or the applicant. */
export const getApplicantResumeController = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authUser = (req as Request & { user?: { _id?: unknown; role?: string } }).user;
        if (!authUser?._id) return next(customError(401, "Unauthorized"));
        const { jobId, applicationId } = req.params;
        if (!Types.ObjectId.isValid(String(jobId)) || !Types.ObjectId.isValid(String(applicationId))) {
            return next(customError(404, "Resume not found"));
        }
        const job = await Job.findById(jobId).select("recruiter applicants._id applicants.candidateId applicants.resume").lean();
        type StoredApplicant = { _id?: unknown; candidateId?: unknown; resume?: string };
        const applicants = (job?.applicants ?? []) as unknown as StoredApplicant[];
        const applicant = applicants.find((item) => String(item._id) === String(applicationId));
        if (!job || !applicant?.resume) return next(customError(404, "Resume not found"));

        const userId = String(authUser._id);
        const allowed = authUser.role === "admin" || String(job.recruiter) === userId || String(applicant.candidateId) === userId;
        if (!allowed) return next(customError(403, "You can't open this resume"));

        res.redirect(302, signedResumeUrl(applicant.resume));
    } catch (error) {
        next(error);
    }
};
