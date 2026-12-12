import type { Metadata } from "next";
import Link from "next/link";
import ContainerWrapper from "@/components/common/containerWrapper";

export const metadata: Metadata = {
    title: "Privacy Policy | JobSift",
    description: "How JobSift collects, uses and protects your information.",
};

const CONTACT_EMAIL = "jobsift923@gmail.com";
const LAST_UPDATED = "December 12, 2026";

const sections: { title: string; body: React.ReactNode }[] = [
    {
        title: "Who we are",
        body: (
            <p>
                JobSift is a job platform that connects candidates and recruiters, with
                AI-assisted tools for resume analysis, job matching and interview practice.
                This policy explains what information we collect when you use JobSift, why we
                collect it and the choices you have.
            </p>
        ),
    },
    {
        title: "Information we collect",
        body: (
            <ul>
                <li>
                    <strong>Account details:</strong> your name, email address, password (stored
                    only in hashed form) and account type (candidate or recruiter).
                </li>
                <li>
                    <strong>Google sign-in:</strong> if you choose &ldquo;Continue with
                    Google&rdquo;, we receive your name, email address and profile picture from
                    Google. We do not receive your Google password.
                </li>
                <li>
                    <strong>Profile and career information:</strong> anything you add to your
                    profile or resume, such as phone number, location, education, experience,
                    skills, projects, social links and uploaded resume files.
                </li>
                <li>
                    <strong>Recruiter and company information:</strong> company details and the
                    information you submit for recruiter verification.
                </li>
                <li>
                    <strong>Activity on JobSift:</strong> jobs you post, apply to or save,
                    application status updates, messages exchanged with other users, and
                    notifications.
                </li>
                <li>
                    <strong>Session and device information:</strong> login sessions, including
                    browser/device type and IP address, so you can see and manage where you are
                    signed in and so we can keep accounts secure.
                </li>
            </ul>
        ),
    },
    {
        title: "How we use your information",
        body: (
            <ul>
                <li>To create and secure your account and keep you signed in.</li>
                <li>To show your profile and applications to the recruiters you apply to.</li>
                <li>To match candidates with relevant jobs and recruiters with relevant candidates.</li>
                <li>To provide AI features such as resume analysis, match scores and mock interviews.</li>
                <li>To send account emails, such as verification codes, password resets and application updates.</li>
                <li>To prevent abuse, moderate content and keep the platform safe.</li>
            </ul>
        ),
    },
    {
        title: "Services we rely on",
        body: (
            <>
                <p>
                    We use trusted third-party services to run JobSift. They process data only to
                    provide their service to us:
                </p>
                <ul>
                    <li><strong>Hosting and database:</strong> Hostinger (website and server) and MongoDB Atlas (database).</li>
                    <li><strong>File storage:</strong> Cloudinary, for profile pictures and uploaded files.</li>
                    <li><strong>AI providers:</strong> OpenAI and Google Gemini, which process resume and interview content when you use the AI features.</li>
                    <li><strong>Sign-in and email:</strong> Google (for Google sign-in) and Gmail (to send account emails).</li>
                </ul>
            </>
        ),
    },
    {
        title: "Cookies",
        body: (
            <p>
                JobSift uses essential cookies to keep you signed in and to protect your session.
                We do not use advertising or third-party tracking cookies.
            </p>
        ),
    },
    {
        title: "Sharing your information",
        body: (
            <p>
                We do not sell your personal information. Your profile and application details
                are shared with recruiters when you apply to their jobs, and recruiter and
                company details are shown to candidates on job listings. Otherwise, we share
                information only with the service providers listed above, or when required by law.
            </p>
        ),
    },
    {
        title: "Your choices",
        body: (
            <ul>
                <li>You can view and edit your profile information at any time from your profile settings.</li>
                <li>You can see your active sessions and sign out of devices from your settings.</li>
                <li>
                    You can ask us to delete your account and the personal information linked to
                    it by emailing us at the address below.
                </li>
            </ul>
        ),
    },
    {
        title: "Security",
        body: (
            <p>
                We protect your information with measures such as hashed passwords, secure
                (HTTPS) connections and access controls. No online service can be completely
                secure, so please use a strong, unique password.
            </p>
        ),
    },
    {
        title: "Changes to this policy",
        body: (
            <p>
                We may update this policy as JobSift changes. When we do, we will update the
                date at the top of this page.
            </p>
        ),
    },
    {
        title: "Contact us",
        body: (
            <p>
                Questions or requests about your data? Email us at{" "}
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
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
                            Privacy Policy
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
