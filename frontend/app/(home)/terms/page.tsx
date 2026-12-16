import type { Metadata } from "next";
import Link from "next/link";
import ContainerWrapper from "@/components/common/containerWrapper";

export const metadata: Metadata = {
    title: "Terms & Conditions | JobSift",
    description: "The rules for using JobSift as a candidate, recruiter or visitor.",
};

const CONTACT_EMAIL = "jobsift923@gmail.com";
const LAST_UPDATED = "December 16, 2026";

const sections: { title: string; body: React.ReactNode }[] = [
    {
        title: "Agreeing to these terms",
        body: (
            <p>
                By creating an account or using JobSift you agree to these terms and to our{" "}
                <Link href="/privacy">Privacy Policy</Link>. If you do not agree, please do not use
                the platform. JobSift was built as a university final-year project and is offered
                as it is, without paid service guarantees.
            </p>
        ),
    },
    {
        title: "Your account",
        body: (
            <ul>
                <li>You must give accurate information and keep your profile up to date.</li>
                <li>You are responsible for keeping your password safe and for activity on your account.</li>
                <li>One person or company per account. Do not share or sell accounts.</li>
                <li>
                    You can delete your account at any time from your settings. We may keep limited
                    records where needed for security or legal reasons.
                </li>
            </ul>
        ),
    },
    {
        title: "Candidates",
        body: (
            <ul>
                <li>Only apply with resumes, documents and details that are truly yours.</li>
                <li>
                    When you apply, your profile, resume and cover letter are shared with that
                    employer. Employers decide on applications; JobSift does not guarantee interviews
                    or job offers.
                </li>
                <li>Identity documents you upload are used only for verification and are reviewed by our admins.</li>
            </ul>
        ),
    },
    {
        title: "Recruiters and employers",
        body: (
            <ul>
                <li>Post only real, lawful vacancies that you are authorised to fill.</li>
                <li>
                    Job posts are reviewed before they go live, and admins may reject, edit the
                    visibility of or remove posts that break these terms.
                </li>
                <li>
                    Never ask candidates for payment, bank details or passwords to apply or be
                    hired. Use candidate data only for the hiring process it was shared for.
                </li>
                <li>Do not discriminate against candidates on grounds protected by law.</li>
            </ul>
        ),
    },
    {
        title: "AI features",
        body: (
            <p>
                Match scores, resume analysis, mock interview feedback and AI cover-letter drafts
                are suggestions that help you decide; they can be wrong or incomplete. Always check
                AI output yourself. Recruiters must not rely on a match score alone to reject a
                candidate.
            </p>
        ),
    },
    {
        title: "Acceptable use",
        body: (
            <ul>
                <li>No spam, scams, harassment, hate speech or misleading content in jobs, profiles or messages.</li>
                <li>Do not upload malware or files you do not have the right to share.</li>
                <li>Do not scrape the site, probe its security or try to access other users&rsquo; data.</li>
            </ul>
        ),
    },
    {
        title: "Verification badges",
        body: (
            <p>
                Badges show that our admins reviewed the documents submitted (for example an NID,
                company ID card or trade licence). A badge is not an endorsement and does not
                guarantee a person or company. Report anything suspicious to us.
            </p>
        ),
    },
    {
        title: "Suspension and removal",
        body: (
            <p>
                We may hide content, block or delete accounts that break these terms or put other
                users at risk. If you think we made a mistake, contact us and we will review it.
            </p>
        ),
    },
    {
        title: "Liability",
        body: (
            <p>
                JobSift connects candidates and employers but is not a party to any job offer or
                employment contract. To the extent the law allows, we are not responsible for
                decisions made by users, for jobs posted by employers, or for losses caused by
                service interruptions.
            </p>
        ),
    },
    {
        title: "Changes and contact",
        body: (
            <p>
                We may update these terms; the date at the top shows the latest version. Questions?
                Email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the{" "}
                <Link href="/contact">contact page</Link>.
            </p>
        ),
    },
];

const Page = () => {
    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="border-b border-violet-100 bg-[#f4f5ff] pt-28 sm:pt-32">
                <ContainerWrapper>
                    <div className="pb-10 pt-3 sm:pb-14">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">
                            Legal
                        </p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                            Terms &amp; Conditions
                        </h1>
                        <p className="mt-3 text-sm text-slate-500">Last updated: {LAST_UPDATED}</p>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                <div className="mx-auto mt-10 max-w-3xl space-y-6">
                    {sections.map((section) => (
                        <section
                            key={section.title}
                            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
                        >
                            <h2 className="text-lg font-semibold text-slate-900">{section.title}</h2>
                            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-slate-600 [&_a]:font-medium [&_a]:text-violet-700 [&_a]:underline [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-slate-800 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                                {section.body}
                            </div>
                        </section>
                    ))}
                    <p className="text-center text-sm text-slate-500">
                        <Link href="/" className="font-medium text-violet-700 hover:underline">
                            Back to JobSift
                        </Link>
                    </p>
                </div>
            </ContainerWrapper>
        </main>
    );
};

export default Page;
