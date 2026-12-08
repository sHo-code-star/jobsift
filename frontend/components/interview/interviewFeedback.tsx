"use client";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { dateFormate } from "@/utils/dateFormate";
import { CheckCircle2, ChevronDown, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Interview } from "./types";

const scoreTone = (score: number) =>
    score >= 75
        ? "text-emerald-700 bg-emerald-50 ring-emerald-100"
        : score >= 50
          ? "text-amber-700 bg-amber-50 ring-amber-100"
          : "text-rose-700 bg-rose-50 ring-rose-100";

const InterviewFeedbackView = ({ interview }: { interview: Interview }) => {
    const feedback = interview.feedback;
    if (!feedback) return null;

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
                        Overall score
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                        {interview.role}
                        {interview.companyName ? ` at ${interview.companyName}` : ""} ·{" "}
                        {feedback.createdAt ? dateFormate(feedback.createdAt) : ""}
                    </p>
                </div>
                <span
                    className={`inline-flex w-fit items-baseline gap-1 rounded-2xl px-5 py-3 text-4xl font-bold ring-1 ring-inset ${scoreTone(feedback.totalScore)}`}
                >
                    {feedback.totalScore}
                    <span className="text-base font-semibold">/100</span>
                </span>
            </div>

            {feedback.finalAssessment && (
                <div className="rounded-3xl border border-violet-100 bg-violet-50/60 p-6">
                    <h2 className="text-sm font-semibold text-slate-900">Final assessment</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{feedback.finalAssessment}</p>
                </div>
            )}

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">Breakdown</h2>
                <div className="mt-4 space-y-5">
                    {feedback.categoryScores.map((category) => (
                        <div key={category.name}>
                            <div className="flex items-center justify-between gap-3 text-sm">
                                <span className="font-medium text-slate-800">{category.name}</span>
                                <span className="font-semibold text-slate-900">{category.score}/100</span>
                            </div>
                            <Progress value={category.score} className="mt-2 h-2" />
                            {category.comment && (
                                <p className="mt-2 text-xs leading-5 text-slate-500">{category.comment}</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Strengths
                    </h2>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                        {feedback.strengths.length ? (
                            feedback.strengths.map((item) => <li key={item}>• {item}</li>)
                        ) : (
                            <li className="text-slate-500">No clear strengths were identified.</li>
                        )}
                    </ul>
                </div>
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <TriangleAlert className="h-4 w-4 text-amber-600" /> Areas to improve
                    </h2>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                        {feedback.areasForImprovement.length ? (
                            feedback.areasForImprovement.map((item) => <li key={item}>• {item}</li>)
                        ) : (
                            <li className="text-slate-500">Nothing major to improve.</li>
                        )}
                    </ul>
                </div>
            </div>

            {interview.transcript && interview.transcript.length > 0 && (
                <details className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                        Transcript
                        <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                    </summary>
                    <div className="mt-4 space-y-3">
                        {interview.transcript.map((line, index) => (
                            <p key={index} className="text-sm leading-6 text-slate-700">
                                <span className="font-semibold text-slate-900">
                                    {line.role === "user" ? "You" : "Interviewer"}:
                                </span>{" "}
                                {line.content}
                            </p>
                        ))}
                    </div>
                </details>
            )}

            <div className="flex flex-wrap gap-3">
                <Button asChild>
                    <Link href={`/mock-interview/new?jobId=${interview.jobid}`}>
                        <RefreshCw className="mr-2 h-4 w-4" /> Practise again
                    </Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href="/mock-interview">All mock interviews</Link>
                </Button>
            </div>
        </div>
    );
};

export default InterviewFeedbackView;