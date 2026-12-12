import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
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
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/75 px-3.5 py-2 text-sm font-medium text-violet-800 shadow-sm backdrop-blur">
                            <Sparkles className="h-4 w-4" /> A smarter way to find your next role
                        </div>
                        <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl lg:text-[4.25rem]">
                            Your next chapter <span className="text-primary">starts here.</span>
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                            Find work that fits your ambitions. Explore fresh opportunities from companies ready to meet their next great hire.
                        </p>

                        <div className="mt-8">
                            <HeroSearch showCategory={true} />
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
                            <span className="font-semibold text-slate-700">Trending:</span>
                            {["Product Designer", "Frontend Developer", "Marketing"].map((query) => (
                                <Link key={query} href={`/find-jobs/?page=1&title=${encodeURIComponent(query)}`} className="transition-colors hover:text-primary">
                                    {query}
                                </Link>
                            ))}
                        </div>

                        <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-200/80 pt-6 text-sm text-slate-600">
                            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 rounded-full bg-violet-100 p-0.5 text-violet-700" /> Curated opportunities</span>
                            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 rounded-full bg-violet-100 p-0.5 text-violet-700" /> Tools to move forward</span>
                            <Link href="/analyze-resume" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">Explore JobSift <ArrowRight className="h-4 w-4" /></Link>
                        </div>
                    </div>

                    <div className="relative mx-auto w-full max-w-[520px]">
                        <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-violet-300/30 blur-3xl" />
                        <div aria-hidden="true" className="absolute -right-3 -top-3 h-24 w-24 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 opacity-90 max-md:hidden" />
                        <div aria-hidden="true" className="absolute -bottom-4 -left-4 h-16 w-16 rounded-full border-[10px] border-violet-200 max-md:hidden" />
                        <div className="relative">
                            <FreshRoles />
                        </div>
                    </div>
                </div>
            </ContainerWrapper>
        </section>
    );
};

export default Hero;
