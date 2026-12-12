import ApplyJobButton from "@/components/common/applyJobButton";
import ContainerWrapper from "@/components/common/containerWrapper";
import JobDescription from "@/components/common/jobDescription";
import PractiseInterviewButton from "@/components/interview/practiseInterviewButton";
import BookMarkButton from "@/components/ui/bookMarkButton";
import { JobMatchCard } from "@/components/jobs/jobMatchSummary";
import VerifiedCompanyBadge from "@/components/common/verifiedCompanyBadge";
import { notFound } from "next/navigation";
import { dateFormate } from "@/utils/dateFormate";
import { fetcherSever } from "@/utils/fetcherSever";
import { hasSalary as hasSalaryRange, salaryFormat } from "@/utils/salaryFormat";
import CurrencyIcon from "@/components/common/currencyIcon";
import {
    BadgeCheck,
    Check,
    Clock3,
    Laptop,
    ArrowLeft,
    BriefcaseBusiness,
    Building2,
    CalendarDays,
    MapPin,
} from "lucide-react";
import Link from "next/link";

const Page = async ({ params }: { params: Promise<{ jobId: string }> }) => {
    const { jobId } = await params;
    const jobResponse = await fetcherSever(`/job/get-job/${jobId}`);
    // A busy or unreachable server isn't a missing job: show the error page (with retry) instead of 404.
    if (!jobResponse || (jobResponse.success === undefined && jobResponse.error)) {
        throw new Error("We couldn't load this job right now. Please try again.");
    }
    if (!jobResponse.success || !jobResponse.data) notFound();
    const job = jobResponse.data;
    const populatedCompany =
        job?.company &&
        typeof job.company === "object" &&
        (job.company.name || job.company.description || job.company.industry)
            ? job.company
            : null;
    const companyId =
        typeof job?.company === "string" ? job.company : job?.company?._id;
    const companyResponse = !populatedCompany && companyId
        ? await fetcherSever(`/company/get-company/${companyId}`)
        : null;
    const company = populatedCompany ?? companyResponse?.data ?? {};

    const salary = salaryFormat(job?.salaryRange);
    const hasSalary = hasSalaryRange(job?.salaryRange);
    const SalaryIcon = ({ className }: { className?: string }) => (
        <CurrencyIcon currency={salary.currency} className={className} />
    );
    const isExpired =
        !job?.isActive ||
        Boolean(job?.deadline && new Date(job.deadline) <= new Date());

    const cap = (value?: string) => value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
    const typeLabels: Record<string, string> = { "full-time": "Full-time", fulltime: "Full-time", "part-time": "Part-time", contract: "Contract", internship: "Internship" };
    const details = [
        job?.location ? { icon: MapPin, text: cap(job.location) } : null,
        job?.jobType ? { icon: Clock3, text: typeLabels[String(job.jobType).toLowerCase()] ?? cap(job.jobType) } : null,
        job?.employmentMode ? { icon: Laptop, text: cap(job.employmentMode) } : null,
        job?.experienceLevel ? { icon: BriefcaseBusiness, text: `${cap(job.experienceLevel)} level` } : null,
        hasSalary ? { icon: SalaryIcon, text: salary.text } : null,
        job?.deadline ? { icon: CalendarDays, text: `Apply by ${new Date(job.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` } : null,
    ].filter((detail): detail is NonNullable<typeof detail> => detail !== null);

    // A one-line summary from the start of the description.
    const plainDescription = String(job?.description ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;|&#160;/gi, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
    const firstSentence = plainDescription.split(/(?<=[.!?])\s/)[0] ?? "";
    const summary = firstSentence.length > 40
        ? (firstSentence.length > 220 ? `${firstSentence.slice(0, 217).trimEnd()}…` : firstSentence)
        : "";
    const skillNames: string[] = Array.isArray(job?.skillNames) ? job.skillNames.slice(0, 10) : [];
    const categoryNames: string[] = Array.isArray(job?.categoryNames) ? job.categoryNames.slice(0, 4) : [];
    const matchedSkills: string[] = Array.isArray(job?.matchedSkills) ? job.matchedSkills : [];

    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="relative isolate overflow-hidden border-b border-violet-100 bg-[#f5f6ff] pt-28 sm:pt-32">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
                >
                    <div className="absolute -right-28 -top-36 h-[28rem] w-[28rem] rounded-full bg-violet-200/50 blur-3xl" />
                    <div className="absolute -bottom-48 left-[8%] h-[24rem] w-[24rem] rounded-full bg-indigo-100/80 blur-3xl" />
                </div>
                <ContainerWrapper>
                    <div className="pb-10 pt-3 sm:pb-14">
                        <Link
                            href="/find-jobs/?page=1"
                            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-violet-800"
                        >
                            <ArrowLeft className="h-4 w-4" /> Back to jobs
                        </Link>

                        <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-violet-950/5">
                            <div className="h-1.5 bg-gradient-to-r from-violet-600 via-indigo-500 to-sky-400" />
                            <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:p-9">
                                <div className="min-w-0">
                                    {/* Company and freshness */}
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-700 text-white">
                                            <Building2 className="h-5 w-5" />
                                        </span>
                                        <p className="text-sm text-slate-600">
                                            {company?.name && <span className="font-semibold text-slate-900">{company.name}</span>}
                                            {job?.openings && <span> · Posted {dateFormate(job.openings)}</span>}
                                        </p>
                                        {company?.hasVerifiedBadge && <VerifiedCompanyBadge />}
                                        {job?.recruiterVerified && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-100">
                                                <BadgeCheck className="h-3.5 w-3.5" /> Verified recruiter
                                            </span>
                                        )}
                                        {isExpired && (
                                            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-100">
                                                No longer accepting applications
                                            </span>
                                        )}
                                    </div>

                                    <h1 className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl">
                                        {job?.title}
                                    </h1>

                                    {/* Key facts, two columns like Jobright */}
                                    {details.length > 0 && (
                                        <ul className="mt-5 grid gap-x-8 gap-y-3 text-sm text-slate-700 sm:grid-cols-2">
                                            {details.map(({ icon: Icon, text }) => (
                                                <li key={text} className="flex min-w-0 items-center gap-2.5">
                                                    <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                                                    <span className="truncate">{text}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}

                                    {summary && (
                                        <p className="mt-6 border-t border-slate-100 pt-5 text-sm leading-6 text-slate-700">
                                            {company?.name && <strong className="font-semibold text-slate-900">{company.name}</strong>}
                                            {company?.name ? " is hiring a " : "Hiring a "}
                                            <strong className="font-semibold text-slate-900">{job?.title}</strong>. {summary}
                                        </p>
                                    )}

                                    {/* Skills (green when you have them) and categories */}
                                    {(skillNames.length > 0 || categoryNames.length > 0) && (
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {skillNames.map((skill: string) => {
                                                const have = matchedSkills.includes(skill);
                                                return (
                                                    <span key={`s-${skill}`} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${have ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-100" : "bg-violet-50 text-violet-800"}`}>
                                                        {have && <Check className="h-3 w-3" />}{skill}
                                                    </span>
                                                );
                                            })}
                                            {categoryNames.map((category: string) => (
                                                <span key={`c-${category}`} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                                                    {category.replace(/[-_]+/g, " ")}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <div className="mt-6 flex flex-wrap items-center gap-2">
                                        <ApplyJobButton job={job} jobId={jobId} />
                                        {!job?.url && <PractiseInterviewButton jobId={jobId} />}
                                        <BookMarkButton
                                            jobId={jobId}
                                            className="h-10 w-10 rounded-xl border-slate-200 bg-white p-0 text-slate-600 shadow-sm hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800"
                                        />
                                    </div>
                                </div>

                                {/* Match card, top right */}
                                <aside className="lg:pt-1">
                                    <JobMatchCard match={job} />
                                </aside>
                            </div>
                        </div>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                <JobDescription
                    html={job?.description || ""}
                    company={company}
                />
            </ContainerWrapper>
        </main>
    );
};

export default Page;