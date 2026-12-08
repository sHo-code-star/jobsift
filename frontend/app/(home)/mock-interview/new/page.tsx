import ContainerWrapper from "@/components/common/containerWrapper";
import WorkspacePageHeading from "@/components/common/workspacePageHeading";
import InterviewSetupForm from "@/components/interview/interviewSetupForm";
import { Button } from "@/components/ui/button";
import { fetcherSever } from "@/utils/fetcherSever";
import { ArrowLeft, Mic } from "lucide-react";
import Link from "next/link";

const Page = async ({
    searchParams,
}: {
    searchParams: Promise<{ jobId?: string }>;
}) => {
    const { jobId } = await searchParams;
    const jobResponse = jobId ? await fetcherSever(`/job/get-job/${encodeURIComponent(jobId)}`) : null;
    const job = jobResponse?.success ? jobResponse.data : null;
    const companyName = typeof job?.company === "object" ? job.company?.name : undefined;

    return (
        <ContainerWrapper>
            <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-4xl space-y-7 pb-12 pt-16 sm:pt-20">
                <Link
                    href={job ? `/job/${job._id}` : "/mock-interview"}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-violet-800"
                >
                    <ArrowLeft className="h-4 w-4" /> {job ? "Back to job" : "Back to mock interviews"}
                </Link>
                <WorkspacePageHeading
                    title="Practise a mock interview"
                    description={
                        job
                            ? `${job.title}${companyName ? ` at ${companyName}` : ""}: an AI interviewer asks questions out loud, then scores your answers.`
                            : "Pick a job to practise for."
                    }
                    icon={<Mic className="h-5 w-5" />}
                />
                {job ? (
                    <InterviewSetupForm jobId={String(job._id)} />
                ) : (
                    <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                        <p className="text-sm text-slate-600">
                            Open any job and choose <span className="font-semibold">Practise interview</span> to
                            get questions made for that role.
                        </p>
                        <Button asChild className="mt-5">
                            <Link href="/find-jobs/?page=1">Browse jobs</Link>
                        </Button>
                    </div>
                )}
            </div>
        </ContainerWrapper>
    );
};

export default Page;