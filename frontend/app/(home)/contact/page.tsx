import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, ShieldCheck } from "lucide-react";
import ContainerWrapper from "@/components/common/containerWrapper";
import ContactForm from "@/components/common/contactForm";

export const metadata: Metadata = {
    title: "Contact us | JobSift",
    description: "Questions, feedback or need help with your account? Send the JobSift team a message.",
};

const helpLinks = [
    { href: "/verify-identity", title: "Identity verification", text: "Upload or check your documents" },
    { href: "/learning", title: "Learning materials", text: "CV, interview and job search guides" },
    { href: "/privacy", title: "Privacy policy", text: "How we handle your data" },
    { href: "/terms", title: "Terms & conditions", text: "The rules for using JobSift" },
];

export default function ContactPage() {
    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="border-b border-violet-100 bg-[#f4f5ff] pt-28 sm:pt-32">
                <ContainerWrapper>
                    <div className="max-w-2xl pb-10 pt-3 sm:pb-14">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Contact us</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">We&apos;d love to hear from you</h1>
                        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                            Questions about your account, hiring on JobSift, or something that isn&apos;t working? Send us a
                            message and our team will reply by email.
                        </p>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/[0.03] sm:p-8">
                        <h2 className="text-lg font-semibold">Send a message</h2>
                        <p className="mt-1 text-sm text-slate-500">All fields are required.</p>
                        <ContactForm />
                    </section>

                    <aside className="space-y-5">
                        <div className="rounded-3xl border border-slate-200 bg-white p-6">
                            <h2 className="font-semibold">Other ways to reach us</h2>
                            <ul className="mt-4 space-y-4 text-sm">
                                <li className="flex gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Mail className="h-4 w-4" /></span>
                                    <span>
                                        <span className="block font-medium text-slate-900">Email</span>
                                        <a href="mailto:jobsift923@gmail.com" className="text-violet-700 hover:underline">jobsift923@gmail.com</a>
                                    </span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><MapPin className="h-4 w-4" /></span>
                                    <span>
                                        <span className="block font-medium text-slate-900">Based in</span>
                                        <span className="text-slate-600">Sylhet, Bangladesh</span>
                                    </span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-4 w-4" /></span>
                                    <span>
                                        <span className="block font-medium text-slate-900">Report a suspicious job</span>
                                        <span className="text-slate-600">Choose &quot;Report a problem&quot; and include the job link.</span>
                                    </span>
                                </li>
                            </ul>
                        </div>
                        <div className="rounded-3xl border border-slate-200 bg-white p-3">
                            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Quick help</p>
                            {helpLinks.map((link) => (
                                <Link key={link.href} href={link.href} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-violet-50">
                                    <span>
                                        <span className="block text-sm font-semibold text-slate-900">{link.title}</span>
                                        <span className="block text-xs text-slate-500">{link.text}</span>
                                    </span>
                                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                                </Link>
                            ))}
                        </div>
                    </aside>
                </div>
            </ContainerWrapper>
        </main>
    );
}
