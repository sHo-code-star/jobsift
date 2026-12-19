import PricingView from "@/components/premium/pricingView";
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "JobSift Pro plans | JobSift",
    description: "AI mock interviews, learning paths and AI practice for job seekers, from ৳99 for 30 days.",
};

export default function Page() {
    return <PricingView />;
}
