import type { Metadata } from "next";
import Link from "next/link";
import {
    ArrowUpRight,
    BookOpen,
    BriefcaseBusiness,
    Code2,
    FileText,
    GraduationCap,
    Languages,
    MessagesSquare,
    Mic,
    Search,
    Sparkles,
} from "lucide-react";
import ContainerWrapper from "@/components/common/containerWrapper";
import ProLearning from "@/components/learning/proLearning";

export const metadata: Metadata = {
    title: "Learning materials | JobSift",
    description: "Learning paths, AI practice, free courses, guides and tools to build your skills and get hired.",
};

type Resource = { name: string; href: string; description: string; tag: string };

const categories: { title: string; icon: React.ElementType; resources: Resource[] }[] = [
    {
        title: "Programming & web development",
        icon: Code2,
        resources: [
            { name: "freeCodeCamp", href: "https://www.freecodecamp.org/learn", description: "Hands-on certifications in web design, JavaScript, Python and data.", tag: "Free" },
            { name: "The Odin Project", href: "https://www.theodinproject.com", description: "A full-stack web development path built around real projects.", tag: "Free" },
            { name: "CS50 by Harvard", href: "https://cs50.harvard.edu/x/", description: "The classic introduction to computer science and programming.", tag: "Free" },
            { name: "MDN Web Docs", href: "https://developer.mozilla.org/en-US/docs/Learn", description: "The reference for HTML, CSS and JavaScript, with beginner guides.", tag: "Free" },
            { name: "roadmap.sh", href: "https://roadmap.sh", description: "Step-by-step roadmaps for frontend, backend, DevOps and more.", tag: "Free" },
            { name: "LeetCode", href: "https://leetcode.com/problemset/", description: "Coding problems to prepare for technical interviews.", tag: "Free tier" },
        ],
    },
    {
        title: "Courses & certificates",
        icon: GraduationCap,
        resources: [
            { name: "Coursera", href: "https://www.coursera.org", description: "University and industry courses; many can be audited for free.", tag: "Free to audit" },
            { name: "edX", href: "https://www.edx.org", description: "Courses from MIT, Harvard and other universities.", tag: "Free to audit" },
            { name: "Google Career Certificates", href: "https://grow.google/certificates/", description: "Job-ready programs in IT support, data analytics, UX and project management.", tag: "Certificate" },
            { name: "MIT OpenCourseWare", href: "https://ocw.mit.edu", description: "Lecture notes, videos and exams from real MIT courses.", tag: "Free" },
            { name: "Khan Academy", href: "https://www.khanacademy.org", description: "Maths, statistics, economics and computing basics.", tag: "Free" },
        ],
    },
    {
        title: "Learning in Bangladesh",
        icon: BookOpen,
        resources: [
            { name: "10 Minute School", href: "https://10minuteschool.com", description: "Skills, English and job-prep courses in Bangla.", tag: "Bangla" },
            { name: "Muktopaath", href: "https://muktopaath.gov.bd", description: "The government's free e-learning platform with certificates.", tag: "Bangla" },
        ],
    },
    {
        title: "English & communication",
        icon: Languages,
        resources: [
            { name: "BBC Learning English", href: "https://www.bbc.co.uk/learningenglish", description: "Short lessons on grammar, vocabulary and business English.", tag: "Free" },
            { name: "British Council LearnEnglish", href: "https://learnenglish.britishcouncil.org", description: "Practice for speaking, writing and workplace English.", tag: "Free" },
        ],
    },
];

const guides: { title: string; icon: React.ElementType; tips: string[] }[] = [
    {
        title: "Write a CV that gets read",
        icon: FileText,
        tips: [
            "Keep it to one or two pages, with your most relevant experience first.",
            "Start each point with an action verb and add a number where you can (\"cut load time by 40%\").",
            "Match your skills section to the words used in the job post.",
            "Add projects, GitHub or a portfolio link if you're a fresh graduate.",
            "Save as PDF and use a clear file name, like Firstname-Lastname-CV.pdf.",
        ],
    },
    {
        title: "Prepare for the interview",
        icon: MessagesSquare,
        tips: [
            "Research the company: what it makes, who it serves and recent news.",
            "Prepare short stories using STAR: Situation, Task, Action, Result.",
            "Practise \"Tell me about yourself\" in under two minutes.",
            "For technical roles, revise the basics and talk through your thinking out loud.",
            "Prepare two or three questions to ask the interviewer at the end.",
        ],
    },
    {
        title: "Search smarter",
        icon: Search,
        tips: [
            "Complete your JobSift profile so your match scores are accurate.",
            "Save jobs you like and apply well before the deadline.",
            "Tailor your CV for each application instead of sending one version everywhere.",
            "Keep a simple list of where you applied and when to follow up.",
            "Connect with people in your field on LinkedIn and ask for referrals.",
        ],
    },
];

const tools = [
    { name: "Build a resume", href: "/build-resume", description: "Create a clean CV from our templates.", icon: FileText },
    { name: "Analyze your resume", href: "/analyze-resume", description: "Get AI feedback on your CV for a role.", icon: Sparkles },
    { name: "Mock interview", href: "/mock-interview", description: "Practise answering interview questions.", icon: Mic },
    { name: "Find jobs", href: "/find-jobs?page=1", description: "Browse open roles and see your match.", icon: BriefcaseBusiness },
];

const Page = () => {
    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="border-b border-violet-100 bg-[#f4f5ff] pt-28 sm:pt-32">
                <ContainerWrapper>
                    <div className="max-w-2xl pb-10 pt-3 sm:pb-14">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Resources</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Learning materials</h1>
                        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                            Job-focused learning paths and AI practice with Learning Pro, plus free courses,
                            practical guides and JobSift tools to help you get ready for interviews.
                        </p>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                {/* Premium: learning paths and AI practice */}
                <ProLearning />

                {/* JobSift tools */}
                <section className="mt-10">
                    <h2 className="text-lg font-semibold">Practise on JobSift</h2>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {tools.map(({ name, href, description, icon: Icon }) => (
                            <Link
                                key={name}
                                href={href}
                                className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-violet-200 hover:shadow-lg hover:shadow-violet-950/5"
                            >
                                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <p className="mt-3 font-semibold text-slate-900 group-hover:text-violet-800">{name}</p>
                                <p className="mt-1 text-sm text-slate-600">{description}</p>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* Short guides */}
                <section className="mt-12">
                    <h2 className="text-lg font-semibold">Career guides</h2>
                    <div className="mt-4 grid gap-4 lg:grid-cols-3">
                        {guides.map(({ title, icon: Icon, tips }) => (
                            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
                                <div className="flex items-center gap-2.5">
                                    <Icon className="h-5 w-5 text-violet-700" />
                                    <h3 className="font-semibold text-slate-900">{title}</h3>
                                </div>
                                <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
                                    {tips.map((tip) => <li key={tip}>{tip}</li>)}
                                </ul>
                            </article>
                        ))}
                    </div>
                </section>

                {/* External resources */}
                {categories.map(({ title, icon: Icon, resources }) => (
                    <section key={title} className="mt-12">
                        <h2 className="flex items-center gap-2 text-lg font-semibold">
                            <Icon className="h-5 w-5 text-violet-700" /> {title}
                        </h2>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {resources.map((resource) => (
                                <a
                                    key={resource.name}
                                    href={resource.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-violet-200 hover:shadow-lg hover:shadow-violet-950/5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="font-semibold text-slate-900 group-hover:text-violet-800">{resource.name}</p>
                                        <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-violet-700" />
                                    </div>
                                    <p className="mt-1.5 flex-1 text-sm text-slate-600">{resource.description}</p>
                                    <span className="mt-3 w-fit rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                        {resource.tag}
                                    </span>
                                </a>
                            ))}
                        </div>
                    </section>
                ))}

                <p className="mt-12 text-center text-sm text-slate-500">
                    Know a great free resource? Tell us at{" "}
                    <a href="mailto:jobsift923@gmail.com" className="font-medium text-violet-700 hover:underline">
                        jobsift923@gmail.com
                    </a>
                </p>
            </ContainerWrapper>
        </main>
    );
};

export default Page;
