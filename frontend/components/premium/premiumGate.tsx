"use client";

import { Button } from "@/components/ui/button";
import { Feature, taka } from "@/lib/premium";
import { Check, Crown, Lock } from "lucide-react";
import Link from "next/link";

const copy: Record<Feature, { title: string; text: string; points: string[]; plan: string; price: number }> = {
    interviews: {
        title: "AI mock interviews are a Pro feature",
        text: "Practise a real interview for this job, out loud or typed, and get a score and feedback on every answer.",
        points: ["Questions written from the job post", "Feedback on each answer", "Up to 30 interviews a month"],
        plan: "interview-pro",
        price: 149,
    },
    learning: {
        title: "Learning paths and AI practice are a Pro feature",
        text: "Follow step-by-step career courses and practise any skill with AI quizzes and flashcards.",
        points: ["Three job-ready learning paths", "Practice questions with explanations", "AI quizzes and flashcards for any skill"],
        plan: "learning-pro",
        price: 99,
    },
};

/** Shown in place of a premium feature to candidates who have no plan for it. */
const PremiumGate = ({ feature, compact = false }: { feature: Feature; compact?: boolean }) => {
    const item = copy[feature];
    return (
        <div className={`rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-amber-50/60 shadow-sm ${compact ? "p-5" : "p-6 sm:p-8"}`}>
            <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white shadow-md shadow-violet-700/20">
                    <Lock className="h-5 w-5" />
                </span>
                <div className="min-w-0 space-y-3">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">{item.title}</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{item.text}</p>
                    </div>
                    {!compact ? (
                        <ul className="grid gap-1.5 text-sm text-slate-700 sm:grid-cols-3">
                            {item.points.map((point) => (
                                <li key={point} className="flex items-start gap-1.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {point}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Button asChild>
                            <Link href={`/pricing?plan=${item.plan}`}>
                                <Crown className="mr-2 h-4 w-4" /> Unlock from {taka(item.price)} / 30 days
                            </Link>
                        </Button>
                        <Link href="/pricing?plan=jobsift-pro" className="text-sm font-medium text-violet-700 hover:underline">
                            Or get both with JobSift Pro for {taka(199)}
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PremiumGate;
