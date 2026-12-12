import Link from "next/link";
import { ArrowRight, BadgeCheck, MessageCircle, Users, Video } from "lucide-react";
import ContainerWrapper from "../common/containerWrapper";
import Reveal from "../common/reveal";

const perks = [
    { icon: Users, text: "Applicants ranked by how well they match your job" },
    { icon: BadgeCheck, text: "Verified badges for you and your company" },
    { icon: MessageCircle, text: "Private chat and file sharing with candidates" },
    { icon: Video, text: "Send video interview invites in one click" },
];

export default function RecruiterCta() {
    return (
        <section className="bg-white">
            <ContainerWrapper>
                <div className="py-16 md:py-20">
                    <Reveal className="grid overflow-hidden rounded-[2rem] border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-emerald-50/60 lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="p-8 sm:p-12">
                            <p className="text-sm font-semibold text-violet-700">For recruiters</p>
                            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                                Hire the right person, not the most CVs
                            </h2>
                            <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">
                                Post a job for any role in minutes. JobSift shows you the best-matching applicants first,
                                so you spend your time talking to the right people.
                            </p>
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link href="/post-job" className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-semibold text-white shadow-sm shadow-violet-700/25 hover:bg-violet-800">
                                    Post a job <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link href="/about" className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 hover:border-violet-200 hover:text-violet-800">
                                    How it works
                                </Link>
                            </div>
                        </div>
                        <ul className="grid content-center gap-3 border-t border-violet-100 bg-white/60 p-8 sm:p-12 lg:border-l lg:border-t-0">
                            {perks.map(({ icon: Icon, text }, index) => (
                                <Reveal as="li" key={text} delay={150 + index * 90} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:shadow-md">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <span className="text-sm font-medium text-slate-800">{text}</span>
                                </Reveal>
                            ))}
                        </ul>
                    </Reveal>
                </div>
            </ContainerWrapper>
        </section>
    );
}
