import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import gemini from "../config/gemini";
import Job from "../models/job.model";
import User from "../models/user.model";
import customError from "../utils/customError";
import { publishedJobFilter } from "../utils/jobVisibility";

const MAX_LETTER = 5000;

const plainText = (html: unknown, limit: number) =>
    String(html ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, limit);

/**
 * Drafts a cover letter for one job from the candidate's own profile.
 * Advisory only: the draft is returned to the candidate, who edits it before applying.
 * Nothing is saved and the recruiter never sees the draft unless the candidate submits it.
 */
export const generateCoverLetterController = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authUser = req.user as unknown as { _id?: Types.ObjectId | string; role?: string } | undefined;
        if (!authUser?._id) return next(customError(401, "Authentication required"));
        if (authUser.role !== "candidate") return next(customError(403, "Only candidates can generate a cover letter."));

        const { jobId } = req.params;
        if (!Types.ObjectId.isValid(jobId)) return next(customError(400, "Invalid job id"));

        const [job, candidate] = await Promise.all([
            Job.findOne({ _id: jobId, ...publishedJobFilter })
                .select("title description skillsRequired experienceLevel jobType location company")
                .populate("company", "name")
                .populate("skillsRequired", "name")
                .lean(),
            User.findById(authUser._id).select("name skills experience bio about educations jobPreferences location").lean(),
        ]);
        if (!job) return next(customError(404, "Job not found"));
        if (!candidate) return next(customError(404, "Profile not found"));

        const profileSkills = (candidate.skills ?? []).filter(Boolean);
        const profileText = [plainText(candidate.experience, 600), plainText(candidate.bio || candidate.about, 800)].filter(Boolean).join(" ");
        if (!profileSkills.length && profileText.length < 30 && !(candidate.educations ?? []).length) {
            return next(customError(400, "Add your skills, experience or education to your profile first, so the cover letter can be based on real details."));
        }

        const companyName = (job.company as { name?: string } | null)?.name ?? "the company";
        const jobSkills = ((job.skillsRequired ?? []) as unknown as Array<{ name?: string } | string>)
            .map((s) => (typeof s === "string" ? s : s?.name))
            .filter(Boolean)
            .join(", ");
        const education = (candidate.educations ?? [])
            .map((e) => [e.degree, e.institution].filter(Boolean).join(", "))
            .filter(Boolean)
            .join("; ");

        const prompt = `You write short, honest cover letters for job applications.

Write a cover letter for this candidate and job.
Rules:
- 180 to 260 words, plain text, no markdown, no placeholders in square brackets.
- Start with "Dear Hiring Team," and end with "Sincerely," and the candidate's name on the next line.
- Use ONLY facts from the CANDIDATE section below. Never invent employers, years, degrees, links, numbers or achievements.
- The JOB section describes what the employer wants. Never present a job requirement as something the candidate has, studies or is familiar with unless the CANDIDATE section says so.
- Connect the candidate's real skills to the job's required skills; do not claim skills the candidate does not list. If a required skill is missing, you may say the candidate is keen to learn it.
- Never mention the profile itself (for example, do not say that profile details are minimal).
- Friendly, professional tone suitable for Bangladesh and international employers.

JOB
Title: ${job.title}
Company: ${companyName}
Location: ${job.location ?? "Not stated"}
Type / level: ${[job.jobType, job.experienceLevel].filter(Boolean).join(", ") || "Not stated"}
Required skills: ${jobSkills || "Not stated"}
Description: ${plainText(job.description, 2500)}

CANDIDATE
Name: ${candidate.name ?? "The candidate"}
Skills: ${profileSkills.join(", ") || "Not stated"}
Experience: ${plainText(candidate.experience, 600) || "Not stated"}
About: ${plainText(candidate.bio || candidate.about, 800) || "Not stated"}
Education: ${education || "Not stated"}
Location: ${candidate.location ?? "Not stated"}

Return only the letter text.`;

        const text = (await gemini(prompt))
            .replace(/^```[a-z]*\s*/i, "")
            .replace(/```\s*$/, "")
            .trim()
            .slice(0, MAX_LETTER);
        if (!text || text === "{}") return next(customError(502, "The AI service returned an empty draft. Please try again."));

        res.status(200).json({ success: true, data: { coverLetter: text } });
    } catch (err) {
        next(err);
    }
};
