import Hero from "@/components/common/hero";
import FeaturedJob from "@/components/jobs/featuredJob";
import JobCategories from "@/components/jobs/jobCategories";
import HowItWorks from "@/components/home/howItWorks";
import RecruiterCta from "@/components/home/recruiterCta";

export default function Home() {
    return (
        <main className="bg-white text-slate-900">
            <Hero />
            <JobCategories />
            <HowItWorks />
            <FeaturedJob />
            <RecruiterCta />
        </main>
    );
}
