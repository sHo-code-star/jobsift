import type { Metadata } from "next";
import Link from "next/link";
import {
    ArrowRight,
    BadgeCheck,
    BookOpen,
    FileText,
    GraduationCap,
    HeartHandshake,
    MapPin,
    MessageCircle,
    Mic,
    Scale,
    ShieldCheck,
    Sparkles,
} from "lucide-react";
import ContainerWrapper from "@/components/common/containerWrapper";

export const metadata: Metadata = {
    title: "About us | JobSift",
    description: "JobSift helps people in Bangladesh find work that fits, and helps employers hire with confidence.",
};

const features = [
    { icon: Sparkles, title: "Smart job matching", text: "Every job shows how well it fits your skills, experience, location and preferences, so you can apply where you have the best chance." },
    { icon: BadgeCheck, title: "Verified recruiters and companies", text: "Recruiters verify their identity, and companies can verify their trade licence. Look for the green badges." },
    { icon: FileText, title: "CV builder and analyzer", text: "Build a clean CV from templates made for every kind of job, then get AI feedback on how to improve it." },
    { icon: Mic, title: "Mock interviews", text: "Practise answering real interview questions for a role and get feedback before the real thing." },
    { icon: MessageCircle, title: "Private chat and video interviews", text: "Recruiters and candidates talk safely inside JobSift, share files and schedule video interviews." },
    { icon: BookOpen, title: "Learning materials", text: "Free courses and practical guides to build skills, write better CVs and prepare for interviews." },
];

const steps = {
    candidates: [
        "Create a free account and complete your profile.",
        "Upload your NID, passport or driving licence once; an admin approves it.",
        "Find jobs that match you, apply in minutes and track every update.",
    ],
    recruiters: [
        "Sign up with your photo ID and company ID card to get verified.",
        "Post jobs for any role, from software to garments, healthcare and retail.",
        "See the best-matching applicants, chat with them and hire.",
    ],
};

const values = [
    { icon: ShieldCheck, title: "Trust first", text: "Real people and real companies. Documents are checked by our team, and only admins can see them." },
    { icon: Scale, title: "Fair and clear", text: "Match scores show what counts and why, so candidates and recruiters understand every result." },
    { icon: MapPin, title: "Built for Bangladesh", text: "Every district, local salaries in Taka, and jobs across all industries, not just tech." },
    { icon: HeartHandshake, title: "Free for job seekers", text: "Searching, applying, building a CV and learning are free for candidates." },
];

export default function AboutPage() {
    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="relative overflow-hidden border-b border-violet-100 bg-[#f4f5ff] pt-28 sm:pt-32">
                <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-violet-200/50 blur-3xl" />
                <ContainerWrapper>
                    <div className="relative max-w-3xl pb-12 pt-3 sm:pb-16">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">About us</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.1]">
                            Helping people find work that fits, and employers hire with confidence.
                        </h1>
                        <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
                            JobSift is a job platform for Bangladesh. We bring together smart matching, verified recruiters
                            and practical career tools, so finding the right job, or the right person, takes less guesswork.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link href="/find-jobs?page=1" className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-semibold text-white hover:bg-violet-800">
                                Explore jobs <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link href="/post-job" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 hover:border-violet-200 hover:text-violet-800">
                                Post a job
                            </Link>
                        </div>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                <section className="mt-14 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Our mission</p>
                        <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">A fairer, safer way to get hired</h2>
                    </div>
                    <div className="space-y-4 text-[15px] leading-7 text-slate-600">
                        <p>
                            Too many job searches end in silence: applications that disappear, fake listings, and no idea
                            why you weren&apos;t a fit. Employers face the opposite problem, with hundreds of CVs and little
                            way to see who really matches.
                        </p>
                        <p>
                            JobSift fixes both sides. Candidates see how well they match before they apply and follow every
                            step of their application. Recruiters get ranked applicants, verified identities and a private
                            place to talk and interview.
                        </p>
                    </div>
                </section>

                <section className="mt-16">
                    <h2 className="text-xl font-semibold tracking-tight">What JobSift offers</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map(({ icon: Icon, title, text }) => (
                            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
                                <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
                                <p className="mt-1.5 text-sm leading-6 text-slate-600">{text}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="mt-16 grid gap-5 lg:grid-cols-2">
                    {([["For candidates", steps.candidates, "/signup", "Create your account"], ["For recruiters", steps.recruiters, "/signup", "Start hiring"]] as const).map(([title, list, href, cta]) => (
                        <div key={title} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
                            <h2 className="text-lg font-semibold">{title}</h2>
                            <ol className="mt-5 space-y-4">
                                {list.map((step, index) => (
                                    <li key={step} className="flex gap-3">
                                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-700 text-xs font-bold text-white">{index + 1}</span>
                                        <span className="pt-0.5 text-sm leading-6 text-slate-700">{step}</span>
                                    </li>
                                ))}
                            </ol>
                            <Link href={href} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900">
                                {cta} <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                    ))}
                </section>

                <section className="mt-16">
                    <h2 className="text-xl font-semibold tracking-tight">What we care about</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {values.map(({ icon: Icon, title, text }) => (
                            <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
                                <Icon className="h-5 w-5 text-violet-700" />
                                <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
                                <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="mt-16 overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 to-indigo-700 p-8 text-white sm:p-10">
                    <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
                        <div className="flex gap-4">
                            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
                                <GraduationCap className="h-6 w-6" />
                            </span>
                            <div>
                                <h2 className="text-xl font-semibold">Where JobSift started</h2>
                                <p className="mt-2 max-w-2xl text-sm leading-6 text-violet-100">
                                    JobSift began as a final-year project by Computer Science and Engineering students at
                                    Metropolitan University, Sylhet, built to solve the problems we saw friends and family face
                                    when looking for work.
                                </p>
                            </div>
                        </div>
                        <Link href="/contact" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-violet-800 hover:bg-violet-50">
                            Get in touch <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </section>
            </ContainerWrapper>
        </main>
    );
}
