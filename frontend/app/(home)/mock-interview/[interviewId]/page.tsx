"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import WorkspacePageHeading from "@/components/common/workspacePageHeading";
import InterviewFeedbackView from "@/components/interview/interviewFeedback";
import InterviewRoom from "@/components/interview/interviewRoom";
import { Interview, interviewTypeLabel } from "@/components/interview/types";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/state/store";
import { fetcherClient } from "@/utils/fetcherClient";
import { ArrowLeft, Loader2, Mic } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const Page = () => {
    const { interviewId } = useParams<{ interviewId: string }>();
    const { user } = useAuthStore((state) => state);
    const [interview, setInterview] = useState<Interview | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        fetcherClient(`/interview/${interviewId}`).then((res) => {
            if (!active) return;
            if (res?.success) setInterview(res.data);
            else setError(res?.message || "Interview not found.");
        });
        return () => {
            active = false;
        };
    }, [interviewId]);

    const onCompleted = useCallback((updated: Interview) => {
        setInterview(updated);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, []);

    const completed = interview?.status === "completed" && interview.feedback;

    return (
        <ContainerWrapper>
            <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-4xl space-y-7 pb-12 pt-16 sm:pt-20">
                <Link
                    href="/mock-interview"
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-violet-800"
                >
                    <ArrowLeft className="h-4 w-4" /> All mock interviews
                </Link>

                {error ? (
                    <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                        <p className="text-sm text-slate-600">{error}</p>
                        <Button asChild className="mt-5">
                            <Link href="/mock-interview">Back</Link>
                        </Button>
                    </div>
                ) : !interview ? (
                    <div className="flex min-h-60 items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
                    </div>
                ) : (
                    <>
                        <WorkspacePageHeading
                            title={completed ? "Interview feedback" : `${interview.role} interview`}
                            description={`${interviewTypeLabel[interview.type]} · ${interview.level} level · ${interview.questions.length} questions${
                                interview.companyName ? ` · ${interview.companyName}` : ""
                            }`}
                            icon={<Mic className="h-5 w-5" />}
                        />
                        {completed ? (
                            <InterviewFeedbackView interview={interview} />
                        ) : (
                            <InterviewRoom
                                interview={interview}
                                candidateName={String(user?.name ?? "")}
                                onCompleted={onCompleted}
                            />
                        )}
                    </>
                )}
            </div>
        </ContainerWrapper>
    );
};

export default Page;