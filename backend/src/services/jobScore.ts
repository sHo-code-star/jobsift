import { convert } from "html-to-text";

export type MatchProfile = {
    skills?: readonly (string | String)[];
    experience?: string;
    about?: string;
    bio?: string;
    educations?: readonly { degree?: string; institution?: string }[];
    location?: string;
    jobPreferences?: { preferredLocation?: string; jobType?: string; workMode?: string; expectedSalary?: number };
};

export type MatchJob = {
    title?: string;
    description?: string;
    skillsRequired?: readonly (string | { name?: string })[];
    jobCategory?: readonly { name?: string }[];
    tags?: readonly string[];
    experienceLevel?: string;
    location?: string;
    employmentMode?: string;
    jobType?: string;
    salaryRange?: { max?: number };
    jobId?: number;
};

const ignoredWords = new Set([
    "about", "able", "across", "also", "and", "are", "for", "from",
    "have", "into", "job", "our", "the", "their", "this", "with", "you",
    "your", "years", "year", "work", "working", "experience", "role",
    "team", "teams", "will", "who", "what", "where", "when", "while",
    "that", "than", "them", "they", "has", "had", "use", "using", "used",
    "strong", "excellent", "skills", "skill", "including", "such", "like",
]);

const normalize = (value: unknown) =>
    String(value ?? "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9+#]+/g, " ")
        .trim();

const wordsFrom = (value: unknown) =>
    normalize(value)
        .split(/\s+/)
        .filter((word) => word.length > 2 && !ignoredWords.has(word));

const getExperienceRank = (experience?: string) => {
    const value = normalize(experience);
    if (!value) return undefined;
    if (/\b(?:lead|principal|director|executive)\b/.test(value)) return 3;
    if (/\b(?:senior|sr)\b/.test(value)) return 2;
    if (/\b(?:mid|intermediate)\b/.test(value)) return 1;

    const duration = experience?.match(/(\d+(?:\.\d+)?)\s*(months?\b|mos?\b|years?\b|yrs?\b)?/i);
    if (!duration) return undefined;
    const amount = Number(duration[1]);
    const years = /^mo/i.test(duration[2] ?? "") ? amount / 12 : amount;
    if (years >= 8) return 3;
    if (years >= 4) return 2;
    if (years >= 2) return 1;
    return 0;
};

const levelRanks: Record<string, number> = {
    entry: 0,
    junior: 0,
    internship: 0,
    mid: 1,
    intermediate: 1,
    senior: 2,
    lead: 3,
    principal: 3,
};

const isSkillMatch = (profileSkill: string, requiredSkill: string) => {
    const aliases: Record<string, string> = {
        reactjs: "react",
        nodejs: "node",
        vuejs: "vue",
        javascript: "js",
        typescript: "ts",
    };
    const canonicalizeSkill = (skill: string) => {
        const compact = normalize(skill).replace(/[^a-z0-9+#]/g, "");
        return aliases[compact] ?? compact;
    };
    if (canonicalizeSkill(profileSkill) === canonicalizeSkill(requiredSkill)) {
        return true;
    }

    const profileWords = wordsFrom(profileSkill);
    const requiredWords = wordsFrom(requiredSkill);
    if (!profileWords.length || !requiredWords.length) return false;
    return requiredWords.every((word) => profileWords.includes(word));
};

/** One part of the match score, for the breakdown shown to people. */
export type MatchFactor = {
    key: "skills" | "experience" | "location" | "jobType" | "workMode" | "salary" | "background";
    label: string;
    score: number;
    detail: string;
};

export function scoreJob(user: MatchProfile, job: MatchJob) {
    const profileSkills = (user.skills ?? []).map((skill: unknown) => String(skill));
    const requiredSkills = (job.skillsRequired ?? [])
        .map((skill) => typeof skill === "string" ? skill : skill?.name)
        .filter((skill: unknown): skill is string => typeof skill === "string" && Boolean(skill.trim()));

    const aboutText = convert(String(user.about ?? ""), { wordwrap: false });
    const educationText = (user.educations ?? [])
        .map((education) => `${education.degree ?? ""} ${education.institution ?? ""}`)
        .join(" ");
    const profileText = [
        user.bio,
        aboutText,
        educationText,
        profileSkills.join(" "),
    ].filter(Boolean).join(" ");
    const profileWords = new Set(wordsFrom(profileText));

    const jobText = [
        job.title,
        job.description ? convert(String(job.description), { wordwrap: false }) : "",
        ...(job.tags ?? []),
        ...requiredSkills,
        ...(job.jobCategory ?? []).map((category) => category?.name ?? ""),
    ].join(" ");
    const jobWords = new Set(wordsFrom(jobText));

    let totalWeight = 0;
    let weightedScore = 0;
    const reasons: string[] = [];
    const factors: MatchFactor[] = [];
    const addFactor = (key: MatchFactor["key"], label: string, score: number, detail: string) =>
        factors.push({ key, label, score: Math.round(Math.max(0, Math.min(1, score)) * 100), detail });
    const matchedSkills = requiredSkills.filter((required: string) =>
        profileSkills.some((profileSkill: string) => isSkillMatch(profileSkill, required))
    );

    if (requiredSkills.length) {
        const skillScore = matchedSkills.length / requiredSkills.length;
        totalWeight += 0.5;
        weightedScore += skillScore * 0.5;
        if (matchedSkills.length) {
            reasons.push(`Matches ${matchedSkills.length} of ${requiredSkills.length} required skills`);
        }
        addFactor("skills", "Skills", skillScore, `${matchedSkills.length} of ${requiredSkills.length} required skills`);
    }

    const candidateExperienceRank = getExperienceRank(user.experience);
    const jobExperienceRank = levelRanks[normalize(job.experienceLevel)];
    if (candidateExperienceRank !== undefined && jobExperienceRank !== undefined) {
        const experienceScore = candidateExperienceRank >= jobExperienceRank
            ? 1
            : Math.max(0.15, 1 - (jobExperienceRank - candidateExperienceRank) * 0.4);
        totalWeight += 0.15;
        weightedScore += experienceScore * 0.15;
        if (experienceScore >= 0.7) reasons.push("Fits your experience level");
        addFactor("experience", "Experience", experienceScore,
            experienceScore === 1 ? `Meets the ${normalize(job.experienceLevel)} level` : `Below the ${normalize(job.experienceLevel)} level`);
    }

    const preferredLocation = user.jobPreferences?.preferredLocation || user.location;
    const jobLocation = normalize(job.location);
    const isRemote = /\bremote\b/.test(normalize(job.employmentMode) + " " + jobLocation);
    if (preferredLocation && (jobLocation || isRemote)) {
        const candidateLocation = normalize(preferredLocation);
        const locationMatches = Boolean(
            candidateLocation &&
                jobLocation &&
                (jobLocation.includes(candidateLocation) || candidateLocation.includes(jobLocation))
        );
        const locationScore = locationMatches ? 1 : isRemote ? 0.85 : 0.1;
        totalWeight += 0.15;
        weightedScore += locationScore * 0.15;
        if (locationMatches) reasons.push("Matches your preferred location");
        else if (isRemote) reasons.push("Remote work may fit your location preference");
        addFactor("location", "Location", locationScore,
            locationMatches ? "Same area as the job" : isRemote ? "Remote job" : "Different location");
    }

    const preferredJobType = normalize(user.jobPreferences?.jobType).replace(/\s+/g, "-");
    const jobType = normalize(job.jobType).replace(/\s+/g, "-");
    if (preferredJobType && jobType) {
        const typeMatches = preferredJobType === jobType;
        totalWeight += 0.1;
        weightedScore += (typeMatches ? 1 : 0.1) * 0.1;
        if (typeMatches) reasons.push("Matches your preferred job type");
        addFactor("jobType", "Job type", typeMatches ? 1 : 0.1, typeMatches ? "Preferred job type" : "Different job type");
    }

    const preferredWorkMode = normalize(user.jobPreferences?.workMode).replace(/[\s_-]+/g, "");
    const jobWorkMode = normalize(job.employmentMode).replace(/[\s_-]+/g, "");
    if (preferredWorkMode && preferredWorkMode !== "any" && jobWorkMode) {
        const modeMatches = preferredWorkMode === jobWorkMode;
        totalWeight += 0.1;
        weightedScore += (modeMatches ? 1 : 0.2) * 0.1;
        if (modeMatches) reasons.push("Matches your preferred work arrangement");
        addFactor("workMode", "Work arrangement", modeMatches ? 1 : 0.2, modeMatches ? "Preferred arrangement" : "Different arrangement");
    }

    const expectedSalary = Number(user.jobPreferences?.expectedSalary);
    const salaryMax = Number(job.salaryRange?.max);
    if (job.jobId == null && expectedSalary > 0 && Number.isFinite(expectedSalary) && salaryMax > 0) {
        const salaryScore = salaryMax >= expectedSalary
            ? 1
            : Math.max(0, salaryMax / expectedSalary);
        totalWeight += 0.05;
        weightedScore += salaryScore * 0.05;
        if (salaryScore === 1) reasons.push("Salary range meets your expectation");
        addFactor("salary", "Salary", salaryScore, salaryScore === 1 ? "Meets the expected salary" : "Below the expected salary");
    }

    if (profileWords.size && jobWords.size) {
        const commonWords = [...profileWords].filter((word) => jobWords.has(word));
        const textScore = Math.min(1, commonWords.length / Math.min(profileWords.size, 12));
        totalWeight += 0.1;
        weightedScore += textScore * 0.1;
        if (commonWords.length >= 2) reasons.push("Related to your profile and background");
        addFactor("background", "Background", textScore, commonWords.length >= 2 ? "Profile relates to the role" : "Little overlap with the role");
    }

    const matchPercent = totalWeight
        ? Math.round((weightedScore / totalWeight) * 100)
        : 0;

    return {
        matchPercent,
        matchReasons: reasons.slice(0, 3),
        matchFactors: factors,
        matchedSkills,
        missingSkills: requiredSkills.filter((skill) => !matchedSkills.includes(skill)),
    };
}