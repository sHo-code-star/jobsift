"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import PremiumGate from "@/components/premium/premiumGate";
import { Button } from "@/components/ui/button";
import { fetcherClient } from "@/utils/fetcherClient";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Lightbulb, Loader2 } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import QuizQuestion, { QuizItem } from "./quizQuestion";

interface Lesson {
    slug: string;
    title: string;
    minutes: number;
    body: string;
    practice: QuizItem[];
}

interface Course {
    slug: string;
    title: string;
    summary: string;
    level: string;
    skills: string[];
    lessons: Lesson[];
}

/** Renders the lesson text: "## " headings, "- " bullets, "> " tips and paragraphs. */
function LessonBody({ body }: { body: string }) {
    const blocks: React.ReactNode[] = [];
    let bullets: string[] = [];
    const flush = () => {
        if (!bullets.length) return;
        blocks.push(
            <ul key={`ul-${blocks.length}`} className="list-disc space-y-1.5 pl-5">
                {bullets.map((item) => <li key={item}>{item}</li>)}
            </ul>,
        );
        bullets = [];
    };
    for (const raw of body.split("\n")) {
        const line = raw.trim();
        if (line.startsWith("- ")) {
            bullets.push(line.slice(2));
            continue;
        }
        flush();
        if (!line) continue;
        if (line.startsWith("## ")) {
            blocks.push(<h3 key={blocks.length} className="pt-2 text-lg font-semibold text-slate-900">{line.slice(3)}</h3>);
        } else if (line.startsWith("> ")) {
            blocks.push(
                <p key={blocks.length} className="flex gap-2 rounded-2xl bg-amber-50 p-4 text-amber-900">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {line.slice(2).replace(/^Tip:\s*/, "")}
                </p>,
            );
        } else {
            blocks.push(<p key={blocks.length}>{line}</p>);
        }
    }
    flush();
    return <div className="space-y-4 break-words text-[15px] leading-7 text-slate-700">{blocks.map((block, index) => <Fragment key={index}>{block}</Fragment>)}</div>;
}

const doneKey = (slug: string) => `jobsift:course:${slug}`;

const CourseView = ({ slug }: { slug: string }) => {
    const [course, setCourse] = useState<Course | null>(null);
    const [state, setState] = useState<"loading" | "ready" | "locked" | "missing">("loading");
    const [current, setCurrent] = useState(0);
    const [done, setDone] = useState<string[]>([]);

    useEffect(() => {
        fetcherClient(`/learning/courses/${encodeURIComponent(slug)}`).then((res) => {
            if (res?.success) {
                setCourse(res.data as Course);
                setState("ready");
                try {
                    setDone(JSON.parse(window.localStorage.getItem(doneKey(slug)) ?? "[]"));
                } catch {
                    setDone([]);
                }
            } else setState(res?.httpStatus === 402 ? "locked" : "missing");
        });
    }, [slug]);

    const lesson = course?.lessons[current];

    const markDone = () => {
        if (!lesson) return;
        const next = done.includes(lesson.slug) ? done : [...done, lesson.slug];
        setDone(next);
        try {
            window.localStorage.setItem(doneKey(slug), JSON.stringify(next));
        } catch {
            // Progress is a convenience; ignore storage errors.
        }
        if (course && current < course.lessons.length - 1) {
            setCurrent(current + 1);
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    return (
        <ContainerWrapper>
            <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-6xl pb-14 pt-24 sm:pt-28">
                <Link href="/learning#pro" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 hover:underline">
                    <ArrowLeft className="h-4 w-4" /> All learning paths
                </Link>

                {state === "loading" ? (
                    <div className="flex min-h-72 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
                ) : state === "locked" ? (
                    <div className="mt-6"><PremiumGate feature="learning" /></div>
                ) : state === "missing" || !course || !lesson ? (
                    <p className="mt-10 text-center text-sm text-slate-600">This learning path was not found.</p>
                ) : (
                    <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
                        <aside className="min-w-0 space-y-4 lg:sticky lg:top-28 lg:self-start">
                            <div>
                                <h1 className="text-xl font-semibold leading-snug text-slate-900">{course.title}</h1>
                                <p className="mt-2 text-sm text-slate-600">{course.summary}</p>
                                <p className="mt-2 text-xs text-slate-500">
                                    {done.length} of {course.lessons.length} lessons done · {course.level}
                                </p>
                            </div>
                            <ol className="space-y-1.5">
                                {course.lessons.map((item, index) => (
                                    <li key={item.slug}>
                                        <button
                                            type="button"
                                            onClick={() => setCurrent(index)}
                                            className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                                                index === current ? "bg-violet-50 font-semibold text-violet-900" : "text-slate-700 hover:bg-slate-50"
                                            }`}
                                        >
                                            {done.includes(item.slug) ? (
                                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                            ) : (
                                                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full border border-slate-300 text-[10px]">{index + 1}</span>
                                            )}
                                            {item.title}
                                        </button>
                                    </li>
                                ))}
                            </ol>
                        </aside>

                        <article key={lesson.slug} className="min-w-0 space-y-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                            <header>
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">Lesson {current + 1}</p>
                                <h2 className="mt-2 text-2xl font-semibold text-slate-900">{lesson.title}</h2>
                                <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500"><Clock className="h-4 w-4" /> {lesson.minutes} min read</p>
                            </header>
                            <LessonBody body={lesson.body} />

                            <section className="space-y-3 border-t border-slate-100 pt-6">
                                <h3 className="text-lg font-semibold text-slate-900">Check your understanding</h3>
                                {lesson.practice.map((item, index) => (
                                    <QuizQuestion key={`${lesson.slug}-${index}`} item={item} number={index + 1} />
                                ))}
                            </section>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <Button variant="outline" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
                                    <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                                </Button>
                                <Button onClick={markDone}>
                                    {current < course.lessons.length - 1 ? (
                                        <>Mark done and continue <ArrowRight className="ml-2 h-4 w-4" /></>
                                    ) : (
                                        <>Mark done <CheckCircle2 className="ml-2 h-4 w-4" /></>
                                    )}
                                </Button>
                            </div>
                        </article>
                    </div>
                )}
            </div>
        </ContainerWrapper>
    );
};

export default CourseView;
