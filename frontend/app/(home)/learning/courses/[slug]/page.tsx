import CourseView from "@/components/learning/courseView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Learning path | JobSift" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return <CourseView slug={slug} />;
}
