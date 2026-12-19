"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import PremiumGate from "@/components/premium/premiumGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePremium } from "@/hooks/use-premium";
import { sendJson } from "@/lib/premium";
import { ArrowLeft, ArrowRight, Brain, Loader2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import QuizQuestion, { QuizItem } from "./quizQuestion";

type Kind = "quiz" | "flashcards";
type Level = "beginner" | "intermediate" | "advanced";
type Card = { front: string; back: string };

const levels: Level[] = ["beginner", "intermediate", "advanced"];

function Flashcards({ cards }: { cards: Card[] }) {
    const [index, setIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const card = cards[index];
    const go = (step: number) => {
        setIndex((value) => Math.min(cards.length - 1, Math.max(0, value + step)));
        setFlipped(false);
    };
    return (
        <div className="space-y-4">
            <button
                type="button"
                onClick={() => setFlipped((value) => !value)}
                className={`flex min-h-56 w-full flex-col items-center justify-center rounded-3xl border p-8 text-center transition ${
                    flipped ? "border-emerald-200 bg-emerald-50" : "border-violet-200 bg-violet-50/60"
                }`}
            >
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{flipped ? "Answer" : "Question"}</span>
                <span className="mt-3 text-lg font-medium leading-relaxed text-slate-900">{flipped ? card.back : card.front}</span>
                <span className="mt-4 text-xs text-slate-500">Tap to {flipped ? "see the question" : "reveal the answer"}</span>
            </button>
            <div className="flex items-center justify-between">
                <Button variant="outline" onClick={() => go(-1)} disabled={index === 0}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                <span className="text-sm text-slate-500">{index + 1} / {cards.length}</span>
                <Button variant="outline" onClick={() => go(1)} disabled={index === cards.length - 1}>Next <ArrowRight className="ml-2 h-4 w-4" /></Button>
            </div>
        </div>
    );
}

/** AI quizzes and flashcards for any skill (Learning Pro). */
const PracticeView = () => {
    const { access, refresh } = usePremium();
    const [skill, setSkill] = useState("");
    const [kind, setKind] = useState<Kind>("quiz");
    const [level, setLevel] = useState<Level>("beginner");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [locked, setLocked] = useState(false);
    const [result, setResult] = useState<{ skill: string; kind: Kind; items: (QuizItem | Card)[] } | null>(null);
    const [score, setScore] = useState(0);
    const [answered, setAnswered] = useState(0);

    useEffect(() => {
        const fromLink = new URLSearchParams(window.location.search).get("skill");
        if (!fromLink) return;
        const timer = window.setTimeout(() => setSkill(fromLink.slice(0, 60)), 0);
        return () => window.clearTimeout(timer);
    }, []);

    const noAccess = locked || (access !== undefined && !access?.learning.active);

    const generate = async (event: React.FormEvent) => {
        event.preventDefault();
        setLoading(true);
        setError("");
        setResult(null);
        const res = await sendJson("/learning/practice", { skill, kind, level });
        if (res.ok && res.data?.items) {
            setResult({ skill: res.data.skill, kind: res.data.kind, items: res.data.items });
            setScore(0);
            setAnswered(0);
            refresh();
        } else if (res.status === 402) {
            setLocked(true);
        } else {
            setError(res.message || "Could not make the practice set. Please try again.");
        }
        setLoading(false);
    };

    return (
        <ContainerWrapper>
            <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-3xl space-y-6 pb-14 pt-24 sm:pt-28">
                <Link href="/learning#pro" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 hover:underline">
                    <ArrowLeft className="h-4 w-4" /> Learning
                </Link>
                <header className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white"><Brain className="h-5 w-5" /></span>
                    <div>
                        <h1 className="text-2xl font-semibold text-slate-900">AI practice</h1>
                        <p className="mt-1 text-sm text-slate-600">Get a quiz or flashcards for any skill, at your level. Great for skills a job says you&apos;re missing.</p>
                    </div>
                </header>

                {noAccess ? <PremiumGate feature="learning" /> : null}

                <form onSubmit={generate} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="space-y-2">
                        <label htmlFor="skill" className="text-sm font-semibold text-slate-900">Skill</label>
                        <Input id="skill" value={skill} onChange={(event) => setSkill(event.target.value.slice(0, 60))} placeholder="e.g. React, SQL, Excel, Digital marketing" />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <fieldset>
                            <legend className="text-sm font-semibold text-slate-900">Format</legend>
                            <div className="mt-2 flex gap-2">
                                {(["quiz", "flashcards"] as Kind[]).map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={kind === value}
                                        onClick={() => setKind(value)}
                                        className={`h-10 flex-1 rounded-xl border text-sm font-semibold capitalize transition ${
                                            kind === value ? "border-violet-300 bg-violet-50 text-violet-800 ring-2 ring-violet-100" : "border-slate-200 text-slate-700"
                                        }`}
                                    >
                                        {value}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                        <fieldset>
                            <legend className="text-sm font-semibold text-slate-900">Level</legend>
                            <div className="mt-2 flex gap-2">
                                {levels.map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={level === value}
                                        onClick={() => setLevel(value)}
                                        className={`h-10 flex-1 rounded-xl border text-xs font-semibold capitalize transition ${
                                            level === value ? "border-violet-300 bg-violet-50 text-violet-800 ring-2 ring-violet-100" : "border-slate-200 text-slate-700"
                                        }`}
                                    >
                                        {value}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                    </div>
                    {error ? <p className="text-sm text-rose-600">{error}</p> : null}
                    <div className="flex flex-wrap items-center gap-3">
                        <Button type="submit" size="lg" disabled={loading || skill.trim().length < 2 || noAccess}>
                            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Writing questions…</> : `Make ${kind === "quiz" ? "a quiz" : "flashcards"}`}
                        </Button>
                        {access?.learning.active ? (
                            <span className="text-xs text-slate-500">
                                {access.learning.practiceUsedThisMonth} of {access.learning.practiceMonthlyLimit} practice sets used this month
                            </span>
                        ) : null}
                    </div>
                </form>

                {result ? (
                    <section className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-lg font-semibold text-slate-900">
                                {result.skill} · {result.kind === "quiz" ? "Quiz" : "Flashcards"}
                            </h2>
                            {result.kind === "quiz" ? (
                                <span className="rounded-full bg-violet-50 px-3 py-1 text-sm font-semibold text-violet-800">
                                    Score {score} / {answered}
                                </span>
                            ) : null}
                        </div>
                        {result.kind === "quiz" ? (
                            (result.items as QuizItem[]).map((item, index) => (
                                <QuizQuestion
                                    key={`${result.skill}-${index}-${item.question}`}
                                    item={item}
                                    number={index + 1}
                                    onAnswer={(correct) => {
                                        setAnswered((value) => value + 1);
                                        if (correct) setScore((value) => value + 1);
                                    }}
                                />
                            ))
                        ) : (
                            <Flashcards cards={result.items as Card[]} />
                        )}
                        <Button variant="outline" onClick={() => setResult(null)}><RotateCcw className="mr-2 h-4 w-4" /> Practise something else</Button>
                    </section>
                ) : null}
            </div>
        </ContainerWrapper>
    );
};

export default PracticeView;
