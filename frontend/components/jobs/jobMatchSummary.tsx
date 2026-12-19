import { cn } from "@/lib/utils";
import { Check, Crown, Minus, Sparkles } from "lucide-react";
import Link from "next/link";

type MatchFactor = { key: string; label: string; score: number; detail: string };

type JobMatch = {
    matchPercent?: number | null;
    matchReasons?: string[];
    matchFactors?: MatchFactor[];
    matchedSkills?: string[];
    missingSkills?: string[];
};

const levelOf = (percent: number) =>
    percent >= 75
        ? { label: "Strong match", ring: "#059669", text: "text-emerald-700", soft: "bg-emerald-50" }
        : percent >= 50
          ? { label: "Good match", ring: "#7c3aed", text: "text-violet-700", soft: "bg-violet-50" }
          : percent >= 30
            ? { label: "Fair match", ring: "#d97706", text: "text-amber-700", soft: "bg-amber-50" }
            : { label: "Low match", ring: "#94a3b8", text: "text-slate-600", soft: "bg-slate-100" };

const barColor = (score: number) =>
    score >= 75 ? "bg-emerald-500" : score >= 50 ? "bg-violet-500" : score >= 30 ? "bg-amber-400" : "bg-slate-300";

function ScoreRing({ percent, color, size = 64 }: { percent: number; color: string; size?: number }) {
    const stroke = size >= 64 ? 7 : size >= 44 ? 5 : 3.5;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    return (
        <div className="relative shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#ede9fe" strokeWidth={stroke} />
                <circle className="ring-draw" style={{ ["--ring-full" as string]: String(circumference) }} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke}
                    strokeLinecap="round" strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - Math.max(0, Math.min(100, percent)) / 100)} />
            </svg>
            <span className={cn("absolute inset-0 grid place-items-center font-bold text-slate-900", size >= 64 ? "text-base" : size >= 44 ? "text-xs" : "text-[9px] tracking-tight")}>
                {percent}%
            </span>
        </div>
    );
}

function SkillChips({ matched, missing }: { matched: string[]; missing: string[] }) {
    if (!matched.length && !missing.length) return null;
    return (
        <div className="flex flex-wrap gap-1.5">
            {matched.map((skill) => (
                <span key={`m-${skill}`} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-100">
                    <Check className="h-3 w-3" />{skill}
                </span>
            ))}
            {missing.map((skill) => (
                <span key={`x-${skill}`} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-inset ring-slate-200">
                    <Minus className="h-3 w-3" />{skill}
                </span>
            ))}
        </div>
    );
}

/**
 * A Jobright-style fit summary: an overall score ring, a breakdown of what the
 * score is made of, and which required skills match. `compact` is for job cards.
 */
export default function JobMatchSummary({ match, compact = false }: { match: JobMatch; compact?: boolean }) {
    if (typeof match.matchPercent !== "number") return null;
    const percent = match.matchPercent;
    const level = levelOf(percent);
    const factors = match.matchFactors ?? [];
    const matched = match.matchedSkills ?? [];
    const missing = match.missingSkills ?? [];

    if (compact) {
        // One slim row on job cards, so the job itself stays the focus.
        const required = matched.length + missing.length;
        if (percent <= 0) {
            return (
                <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                    Add skills to your profile to see how well you match.
                </p>
            );
        }
        return (
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                <ScoreRing percent={percent} color={level.ring} size={34} />
                <p className="min-w-0 text-sm">
                    <span className={cn("font-semibold", level.text)}>{level.label}</span>
                    {required > 0 && (
                        <span className="text-slate-500"> · {matched.length} of {required} skills</span>
                    )}
                </p>
            </div>
        );
    }

    return (
        <section className="rounded-2xl border border-violet-100 bg-gradient-to-br from-white to-violet-50/60 p-4 sm:p-5" aria-label="How well this job fits">
            <div className="flex items-center gap-4">
                <ScoreRing percent={percent} color={level.ring} />
                <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-700">
                        <Sparkles className="h-3.5 w-3.5" /> Your fit
                    </p>
                    <p className={cn("mt-0.5 text-lg font-semibold", level.text)}>{level.label}</p>
                    {match.matchReasons?.[0] && <p className="text-sm text-slate-500">{match.matchReasons[0]}</p>}
                </div>
            </div>

            {factors.length > 0 && (
                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                    {factors.map((factor) => (
                        <div key={factor.key} className="rounded-xl bg-white p-3 ring-1 ring-slate-100">
                            <div className="flex items-center justify-between gap-2 text-sm">
                                <dt className="font-medium text-slate-800">{factor.label}</dt>
                                <dd className="font-semibold text-slate-900">{factor.score}%</dd>
                            </div>
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                <div className={cn("h-full rounded-full", barColor(factor.score))} style={{ width: `${factor.score}%` }} />
                            </div>
                            <p className="mt-1.5 text-xs text-slate-500">{factor.detail}</p>
                        </div>
                    ))}
                </dl>
            )}

            {(matched.length > 0 || missing.length > 0) && (
                <div className="mt-5 space-y-2">
                    <p className="text-sm font-semibold text-slate-800">
                        Skills <span className="font-normal text-slate-500">· {matched.length} of {matched.length + missing.length} required</span>
                    </p>
                    <SkillChips matched={matched} missing={missing} />
                </div>
            )}
        </section>
    );
}

/**
 * The match card for the top of a job page (Jobright style): a big percentage,
 * the match level and what it's made of. Shows a sign-in prompt when there's no score.
 */
export function JobMatchCard({ match }: { match: JobMatch }) {
    if (typeof match.matchPercent !== "number") {
        return (
            <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-700">
                    <Sparkles className="h-3.5 w-3.5" /> Your match
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                    Log in as a candidate to see how well your skills and experience fit this job.
                </p>
                <a href="/login" className="mt-3 inline-flex rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800">
                    See my match
                </a>
            </div>
        );
    }
    const percent = match.matchPercent;
    const level = levelOf(percent);
    const factors = match.matchFactors ?? [];
    const missing = match.missingSkills ?? [];
    return (
        <div className={cn("rounded-2xl p-1.5", level.soft)} aria-label="Your match for this job">
            <div className="flex items-end justify-between gap-3 px-3.5 pb-3 pt-2.5">
                <p className="text-4xl font-bold tracking-tight text-slate-950">
                    {percent}<span className="text-xl font-semibold">%</span>
                </p>
                <p className={cn("pb-1 text-xs font-bold uppercase tracking-wider", level.text)}>{level.label}</p>
            </div>
            {factors.length > 0 && (
                <dl className="space-y-2.5 rounded-xl bg-white px-4 py-3.5">
                    {factors.map((factor) => (
                        <div key={factor.key}>
                            <div className="flex items-center justify-between gap-3 text-sm">
                                <dt className="text-slate-700">{factor.label}</dt>
                                <dd className="font-bold text-slate-900">{factor.score}<span className="text-xs font-semibold">%</span></dd>
                            </div>
                            <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100">
                                <div className={cn("h-full rounded-full", barColor(factor.score))} style={{ width: `${factor.score}%` }} />
                            </div>
                        </div>
                    ))}
                </dl>
            )}
            {missing.length > 0 && (
                <div className="mt-1.5 rounded-xl bg-white px-4 py-3.5">
                    <p className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-800">
                        Skills to practise
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                            <Crown className="h-3 w-3" /> Pro
                        </span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {missing.slice(0, 6).map((skill) => (
                            <Link
                                key={skill}
                                href={`/learning/practice?skill=${encodeURIComponent(skill)}`}
                                className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-800 ring-1 ring-inset ring-violet-100 hover:bg-violet-100"
                            >
                                Practise {skill}
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
