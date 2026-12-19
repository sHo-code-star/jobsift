"use client";

import { usePremium } from "@/hooks/use-premium";
import { fetcherClient } from "@/utils/fetcherClient";
import { ArrowRight, BookOpenCheck, Brain, Clock, Crown, Layers, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface CourseSummary {
    slug: string;
    title: string;
    summary: string;
    level: string;
    skills: string[];
    minutes: number;
    practiceQuestions: number;
    lessons: { slug: string; title: string; minutes: number }[];
}

/** The premium part of the learning page: learning paths and AI practice. */
const ProLearning = () => {
    const { access } = usePremium();
    const [courses, setCourses] = useState<CourseSummary[] | null>(null);
    const unlocked = Boolean(access?.learning.active);

    useEffect(() => {
        fetcherClient("/learning/courses").then((res) => setCourses(res?.success ? (res.data as CourseSummary[]) : []));
    }, []);

    return (
        <section id="pro" className="mt-10 scroll-mt-28 rounded-3xl border border-violet-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        <Crown className="h-3.5 w-3.5" /> Learning Pro
                    </p>
                    <h2 className="mt-3 text-xl font-semibold text-slate-900">Learning paths and AI practice</h2>
                    <p className="mt-1 max-w-2xl text-sm text-slate-600">
                        Short, job-focused lessons with practice questions, plus AI quizzes and flashcards for any skill a job asks for.
                    </p>
                </div>
                {!unlocked ? (
                    <Link
                        href="/pricing?plan=learning-pro"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                    >
                        <Crown className="h-4 w-4" /> Unlock from ৳99
                    </Link>
                ) : null}
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
                {(courses ?? []).map((course) => (
                    <Link
                        key={course.slug}
                        href={`/learning/courses/${course.slug}`}
                        className="group flex flex-col rounded-2xl border border-slate-200 p-5 transition hover:border-violet-200 hover:shadow-lg hover:shadow-violet-950/5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><BookOpenCheck className="h-5 w-5" /></span>
                            {!unlocked ? <Lock className="h-4 w-4 text-slate-400" /> : null}
                        </div>
                        <p className="mt-3 font-semibold text-slate-900 group-hover:text-violet-800">{course.title}</p>
                        <p className="mt-1 flex-1 text-sm text-slate-600">{course.summary}</p>
                        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1"><Layers className="h-3.5 w-3.5" /> {course.lessons.length} lessons</span>
                            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {Math.round(course.minutes / 6) / 10} hours</span>
                            <span>{course.practiceQuestions} practice questions</span>
                            <span>{course.level}</span>
                        </p>
                    </Link>
                ))}
                {courses === null ? <p className="text-sm text-slate-500">Loading learning paths…</p> : null}
            </div>

            <Link
                href="/learning/practice"
                className="group mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-gradient-to-r from-violet-50 to-white p-5 transition hover:border-violet-200"
            >
                <span className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-700 text-white"><Brain className="h-5 w-5" /></span>
                    <span>
                        <span className="block font-semibold text-slate-900">AI practice for any skill</span>
                        <span className="block text-sm text-slate-600">Type a skill like React, Excel or SQL and get a quiz or flashcards at your level.</span>
                    </span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700">
                    {unlocked ? "Start practising" : "See how it works"} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </span>
            </Link>
        </section>
    );
};

export default ProLearning;
