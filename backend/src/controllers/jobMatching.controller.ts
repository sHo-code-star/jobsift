import { NextFunction, Request, Response } from "express";
import { MatchJob, scoreJob } from "../services/jobScore";
import Job from "../models/job.model";
import User from "../models/user.model";
import customError from "../utils/customError";
import { publishedJobFilter } from "../utils/jobVisibility";

export const matchJobsController = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authUser = req.user as { _id?: string } | undefined;
        if (!authUser?._id) {
            return next(customError(401, "Authentication required"));
        }

        const user = await User.findById(authUser._id).select("-password").lean();
        if (!user) return next(customError(404, "User not found"));
        if (user.role !== "candidate") return next(customError(403, "Candidate account required"));

        const now = new Date();
        const appliedJobIds = (user.appliedJobs ?? []).map((entry: any) => entry.jobId);
        const jobs = await Job.find({
            ...publishedJobFilter,
            _id: { $nin: appliedJobIds },
            $or: [
                { deadline: { $exists: false } },
                { deadline: null },
                { deadline: { $gt: now } },
            ],
        })
            .populate("company", "name logo website")
            .populate("recruiter", "name")
            .populate({ path: "skillsRequired", select: "name" })
            .populate({ path: "jobCategory", select: "name" })
            .select("jobId title description jobType employmentMode location salaryRange experienceLevel company recruiter skillsRequired jobCategory openings deadline isActive tags createdAt")
            .sort({ createdAt: -1 })
            .limit(500)
            .lean<(MatchJob & { _id: unknown })[]>();

        const profileSignals = {
            skills: Boolean(user.skills?.length),
            experience: Boolean(user.experience),
            location: Boolean(user.location || user.jobPreferences?.preferredLocation),
            preferences: Boolean(user.jobPreferences?.jobType || user.jobPreferences?.workMode || user.jobPreferences?.expectedSalary),
            background: Boolean(user.about || user.bio || user.educations?.length),
        };
        const signalLabels: Record<keyof typeof profileSignals, string> = {
            skills: "Skills",
            experience: "Experience level",
            location: "Location",
            preferences: "Job preferences",
            background: "About and education",
        };
        const usedProfileSignals = (Object.keys(profileSignals) as (keyof typeof profileSignals)[])
            .filter((signal) => profileSignals[signal])
            .map((signal) => signalLabels[signal]);
        const missingProfileDetails = (Object.keys(profileSignals) as (keyof typeof profileSignals)[])
            .filter((signal) => !profileSignals[signal])
            .map((signal) => signalLabels[signal]);

        const matches = jobs
            .map((job) => ({
                ...job,
                ...scoreJob(user, job),
            }))
            .filter((job) => job.matchPercent >= 20)
            .sort((a, b) => b.matchPercent - a.matchPercent)
            .slice(0, 50);

        const completedSignals = usedProfileSignals.length;
        const profileReadiness = Math.round((completedSignals / 5) * 100);

        res.status(200).json({
            success: true,
            message: "Personalized job suggestions generated successfully",
            data: matches,
            meta: {
                profileId: user._id.toString(),
                profileReadiness,
                hasProfileSignals: completedSignals > 0,
                usedProfileSignals,
                missingProfileDetails,
                jobsConsidered: jobs.length,
            },
        });
    } catch (err) {
        next(err);
    }
};