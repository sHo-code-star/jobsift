export type TranscriptLine = {
    role: "user" | "assistant";
    content: string;
};

export type InterviewFeedback = {
    totalScore: number;
    categoryScores: { name: string; score: number; comment: string }[];
    strengths: string[];
    areasForImprovement: string[];
    finalAssessment: string;
    createdAt: string;
};

export type Interview = {
    _id: string;
    role: string;
    type: "technical" | "behavioural" | "mixed";
    level: string;
    questions: string[];
    techstack: string[];
    companyName?: string;
    jobid: string;
    status: "ready" | "completed";
    transcript?: TranscriptLine[];
    feedback?: InterviewFeedback;
    createdAt: string;
};

export const interviewTypeLabel: Record<Interview["type"], string> = {
    technical: "Technical",
    behavioural: "Behavioural",
    mixed: "Mixed",
};