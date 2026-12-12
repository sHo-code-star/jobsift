import Link from "next/link";
import { ArrowRight, FileText, Search, ShieldCheck, Sparkles } from "lucide-react";
import ContainerWrapper from "../common/containerWrapper";
import Reveal from "../common/reveal";

const steps = [
    { icon: FileText, title: "Build your profile", text: "Add your skills, experience and the kind of work you want. Use the CV builder if you need one." },
    { icon: ShieldCheck, title: "Get verified once", text: "Upload your NID, passport or driving licence. An admin approves it, then you can apply anywhere." },
    { icon: Sparkles, title: "See your match", text: "Every job shows how well you fit before you apply, skill by skill, so you apply where it counts." },
    { icon: Search, title: "Apply and follow up", text: "Track every application, chat with recruiters and join video interviews, all in one place." },
];

export default function HowItWorks() {
    return (
        <section className="relative bg-[#f7f8fc]">
            <ContainerWrapper>
                <div className="py-20 md:py-24">
                    <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                        <div className="max-w-xl">
                            <p className="text-sm font-semibold text-violet-700">How JobSift works</p>
                            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                                From sign-up to your next job in four steps
                            </h2>
                        </div>
                        <Link href="/signup" className="inline-flex h-11 w-fit items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-semibold text-white shadow-sm shadow-violet-700/25 hover:bg-violet-800">
                            Create a free account <ArrowRight className="h-4 w-4" />
                        </Link>
                    </Reveal>

                    <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {steps.map(({ icon: Icon, title, text }, index) => (
                            <Reveal as="li" key={title} delay={index * 110} className="relative">
                                {index < steps.length - 1 && (
                                    <span aria-hidden="true" className="absolute left-14 right-0 top-6 hidden border-t-2 border-dashed border-violet-200 lg:block" />
                                )}
                                <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-violet-700 text-white shadow-lg shadow-violet-700/25">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <p className="mt-5 text-xs font-semibold text-violet-700">Step {index + 1}</p>
                                <h3 className="mt-1 text-lg font-semibold text-slate-950">{title}</h3>
                                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
                            </Reveal>
                        ))}
                    </ol>
                </div>
            </ContainerWrapper>
        </section>
    );
}
