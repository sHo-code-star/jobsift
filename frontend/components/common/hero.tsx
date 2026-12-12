import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, Sparkles } from "lucide-react";
import ContainerWrapper from "./containerWrapper";
import FreshRoles from "./freshRoles";
import HeroSearch from "./heroSearch";

const Hero = () => {
    return (
        <section className="relative isolate overflow-hidden bg-[#f6f7ff] pt-28 md:pt-32">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                <div className="absolute -right-32 -top-36 h-[34rem] w-[34rem] rounded-full bg-violet-200/45 blur-3xl" />
                <div className="absolute -bottom-56 left-[28%] h-[30rem] w-[30rem] rounded-full bg-indigo-100/70 blur-3xl" />
                <div className="absolute inset-0 opacity-[0.22] [background-image:radial-gradient(#8586aa_0.7px,transparent_0.7px)] [background-size:24px_24px]" />
            </div>
            <ContainerWrapper>
                <div className="grid items-center gap-8 pb-16 pt-8 md:grid-cols-[1.08fr_0.92fr] md:gap-5 md:pb-24 md:pt-10">
                    <div className="relative z-10 max-w-2xl">
                        <div className="animate-fade-up mb-6 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/75 px-3.5 py-2 text-sm font-medium text-violet-800 shadow-sm backdrop-blur">
                            <Sparkles className="h-4 w-4" /> A smarter way to find your next role
                        </div>
                        <h1 style={{ ["--delay" as string]: "80ms" }} className="animate-fade-up text-5xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl lg:text-[4.25rem]">
                            Your next chapter <span className="text-primary">starts here.</span>
                        </h1>
                        <p style={{ ["--delay" as string]: "160ms" }} className="animate-fade-up mt-6 max-w-xl text-lg leading-8 text-slate-600">
                            Find work that fits your ambitions. Explore fresh opportunities from companies ready to meet their next great hire.
                        </p>

                        <div style={{ ["--delay" as string]: "240ms" }} className="animate-fade-up mt-8">
                            <HeroSearch showCategory={true} />
                        </div>

                        <div style={{ ["--delay" as string]: "320ms" }} className="animate-fade-up mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
                            <span className="font-semibold text-slate-700">Trending:</span>
                            {["Product Designer", "Frontend Developer", "Marketing"].map((query) => (
                                <Link key={query} href={`/find-jobs/?page=1&title=${encodeURIComponent(query)}`} className="transition-colors hover:text-primary">
                                    {query}
                                </Link>
                            ))}
                        </div>

                        <div style={{ ["--delay" as string]: "400ms" }} className="animate-fade-up mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-200/80 pt-6 text-sm text-slate-600">
                            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 rounded-full bg-violet-100 p-0.5 text-violet-700" /> See your match before you apply</span>
                            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 rounded-full bg-violet-100 p-0.5 text-violet-700" /> Verified recruiters</span>
                            <Link href="/find-jobs?page=1" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">Explore jobs <ArrowRight className="h-4 w-4" /></Link>
                        </div>
                    </div>

                    <div className="relative mx-auto w-full max-w-[520px] md:pb-36 md:pt-40">
                        <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-violet-300/30 blur-3xl" />
                        <div aria-hidden="true" className="animate-float-slow absolute -right-3 top-6 h-24 w-24 rounded-3xl bg-gradient-to-br from-violet-500 to-indigo-500 opacity-90 max-md:hidden" />
                        <div aria-hidden="true" className="absolute -left-4 bottom-8 h-16 w-16 rounded-full border-[10px] border-violet-200 max-md:hidden" />

                        {/* Feature previews around the live roles card (decorative). */}
                        <div aria-hidden="true" className="animate-float absolute -left-8 top-0 z-20 w-52 -rotate-2 rounded-2xl border border-white bg-white/95 p-3.5 shadow-xl shadow-violet-950/10 backdrop-blur max-md:hidden">
                            <div className="flex items-center gap-3">
                                <svg width="46" height="46" viewBox="0 0 46 46" className="-rotate-90 shrink-0">
                                    <circle cx="23" cy="23" r="19" fill="none" stroke="#ede9fe" strokeWidth="5" />
                                    <circle className="ring-draw" style={{ ["--ring-full" as string]: "119.4" }} cx="23" cy="23" r="19" fill="none" stroke="#10b981" strokeWidth="5" strokeLinecap="round" strokeDasharray="119.4" strokeDashoffset="15.5" />
                                </svg>
                                <div>
                                    <p className="font-display text-lg font-semibold leading-none text-slate-950">87%</p>
                                    <p className="mt-1 text-xs font-semibold text-emerald-700">Strong match</p>
                                </div>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {["React", "TypeScript", "Figma"].map((skill) => (
                                    <span key={skill} className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                        <Check className="h-3 w-3" />{skill}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div style={{ ["--delay" as string]: "200ms" }} className="animate-fade-up relative z-10">
                            <FreshRoles />
                        </div>

                        <div aria-hidden="true" className="animate-float-slow absolute -right-6 bottom-0 z-20 flex w-64 rotate-1 items-start gap-3 rounded-2xl border border-white bg-white/95 p-3.5 shadow-xl shadow-violet-950/10 backdrop-blur max-md:hidden">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                                <BadgeCheck className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900">Application approved</p>
                                <p className="mt-0.5 text-xs leading-5 text-slate-500">Nodi Labs will contact you shortly.</p>
                                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    <BadgeCheck className="h-3 w-3" /> Verified company
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </ContainerWrapper>
        </section>
    );
};

export default Hero;
