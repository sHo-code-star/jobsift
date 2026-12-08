/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import WorkspacePageHeading from "@/components/common/workspacePageHeading";
import FeaturedJobCard from "@/components/jobs/featuredJobCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BriefcaseBusiness, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { fetcherClient } from "@/utils/fetcherClient";
import { useLiveUpdates } from "@/context/socketContext";
import { useAuthStore } from "@/state/store";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type SearchParamsProps = {
    page: string;
    title?: string;
    location?: string;
    jobCategory?: string;
    jobType?: string;
    experienceLevel?: string;
};

const Page = () => {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();

    const profileId = params?.profileId || "";
    const isRecruiter = useAuthStore((state) => state.user?.role === "recruiter");
    const currentPage = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const tab = searchParams.get("status") || "published";
    const navigate = (status: string, page: number) => {
        const query = new URLSearchParams(searchParams.toString());
        query.set("status", status);
        query.set("page", String(page));
        router.push(`/profile/${profileId}/my-jobs?${query}`);
    };
    const title = searchParams.get("title") || "";
    const location = searchParams.get("location") || "";
    const jobCategory = searchParams.get("jobCategory") || "";
    const jobType = searchParams.get("jobType") || "";
    const experienceLevel = searchParams.get("experienceLevel") || "";

    const [jobList, setJobList] = useState<any[]>([]);
    const [pagination, setPagination] = useState<any>(null);
    const [loading, setLoading] = useState<boolean>(true);

    const fetchJobs = useCallback(async () => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams({
                limit: "8",
                page: String(currentPage),
                status: tab,
                ...(title ? { title } : {}),
                ...(location ? { location } : {}),
                ...(jobCategory ? { jobCategory } : {}),
                ...(jobType ? { jobType } : {}),
                ...(experienceLevel ? { experienceLevel } : {}),
            }).toString();

            const jobs = await fetcherClient(
                `/job/recruiter/${profileId}?${queryParams}`
            );

            if (!jobs?.success) throw new Error(jobs?.message || "Could not load jobs");
            setJobList(jobs.data);
            setPagination(jobs?.pagination || null);
        } catch (err) {
            console.error("Failed to fetch jobs", err);
            toast.error("Failed to fetch jobs");
        } finally {
            setLoading(false);
        }
    }, [
        currentPage,
        tab,
        experienceLevel,
        jobCategory,
        jobType,
        location,
        profileId,
        title,
    ]);

    // Job approved/rejected by an admin, or a new application: reload the list.
    useLiveUpdates(["job", "application"], () => {
        if (profileId) void fetchJobs();
    });

    useEffect(() => {
        if (profileId) fetchJobs();
    }, [
        profileId,
        currentPage,
        title,
        location,
        jobCategory,
        jobType,
        experienceLevel,
        fetchJobs,
    ]);

    const handleDeleteJob = async (id: string) => {
        setJobList((prev) => prev.filter((job) => job._id !== id));
        toast.success("Job deleted successfully");
    };

    const statuses = [
        { value: "published", label: "Published" },
        { value: "draft", label: "Drafts" },
        { value: "pending", label: "In review" },
        { value: "rejected", label: "Rejected" },
    ];

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
            <WorkspacePageHeading
                title="My job posts"
                description="Manage published roles, drafts, and review decisions."
                icon={<BriefcaseBusiness className="h-5 w-5" />}
                action={isRecruiter ? (
                    <Button asChild className="h-10 shrink-0 rounded-xl bg-violet-700 px-4 font-semibold hover:bg-violet-800">
                        <Link href="/post-job"><Plus className="mr-2 h-4 w-4" />Post a job</Link>
                    </Button>
                ) : undefined}
            />
            <Tabs value={tab} onValueChange={(value) => navigate(value, 1)} className="w-full">
                <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 sm:w-fit">
                    {statuses.map(({ value, label }) => (
                        <TabsTrigger key={value} className="rounded-xl px-4 py-2" value={value}>{label}</TabsTrigger>
                    ))}
                </TabsList>
                {statuses.map(({ value, label }) => {
                    const jobs = jobList.filter((job) => job.status === value);
                    return <TabsContent key={value} value={value}>
                        <div className="grid grid-cols-1 gap-4 pt-4 xl:grid-cols-2">
                            {loading ? <p>Loading jobs…</p> : jobs.length ? jobs.map((job) => (
                                <FeaturedJobCard featuredJobs={job} key={job._id}
                                    isRecuiter={true} onDelete={handleDeleteJob} />
                            )) : <p className="rounded-2xl border border-dashed p-6">No {label.toLowerCase()} jobs on this page.</p>}
                        </div>
                    </TabsContent>;
                })}
            </Tabs>
            {pagination?.totalPages > 1 && (
                <nav aria-label="Job pages" className="flex items-center gap-3">
                    <Button variant="outline" disabled={currentPage === 1} onClick={() => navigate(tab, currentPage - 1)}>Previous</Button>
                    <span>Page {currentPage} of {pagination.totalPages}</span>
                    <Button variant="outline" disabled={currentPage >= pagination.totalPages} onClick={() => navigate(tab, currentPage + 1)}>Next</Button>
                </nav>
            )}
        </div>
    );
};

export default Page;