"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import WorkspacePageHeading from "@/components/common/workspacePageHeading";
import InterviewAllowance from "@/components/interview/interviewAllowance";
import { Interview, interviewTypeLabel } from "@/components/interview/types";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { dateFormate } from "@/utils/dateFormate";
import { fetcherClient } from "@/utils/fetcherClient";
import { CheckCircle2, Loader2, Mic, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

// Shown after SSLCommerz sends the customer back here.
const paymentMessages = {
    success: { tone: "good", text: "Payment received. Your interviews have been added." },
    failed: { tone: "bad", text: "The payment did not go through. You have not been charged for any interviews." },
    cancelled: { tone: "bad", text: "Payment cancelled. Nothing was charged." },
} as const;

const Page = () => {
    const [interviews, setInterviews] = useState<Interview[] | null>(null);
    const [payment, setPayment] = useState<keyof typeof paymentMessages | null>(null);

    useEffect(() => {
        const result = new URLSearchParams(window.location.search).get("payment");
        if (!result || !(result in paymentMessages)) return;
        window.history.replaceState(null, "", window.location.pathname);
        // Shown on the next tick, after the page has rendered once.
        const timer = window.setTimeout(() => setPayment(result as keyof typeof paymentMessages), 0);
        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        fetcherClient("/interview").then((res) => {
            if (res?.success) setInterviews(res.data);
            else {
                setInterviews([]);
                toast.error(res?.message || "Could not load your interviews.");
            }
        });
    }, []);

    const remove = async (id: string) => {
        if (!window.confirm("Delete this mock interview and its feedback?")) return;
        const res = await fetch(`${API_BASE_URL}/interview/${id}`, {
            method: "DELETE",
            credentials: "include",
        });
        if (res.ok) {
            setInterviews((list) => list?.filter((item) => item._id !== id) ?? null);
            toast.success("Interview deleted");
        } else {
            toast.error("Could not delete the interview.");
        }
    };

    return (
        <ContainerWrapper>
            <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-5xl space-y-7 pb-12 pt-16 sm:pt-20">
                <WorkspacePageHeading
                    title="Mock interviews"
                    description="Practise a spoken interview for any job and get scored feedback on your answers."
                    icon={<Mic className="h-5 w-5" />}
                    action={
                        <Button asChild>
                            <Link href="/find-jobs/?page=1">Pick a job</Link>
                        </Button>
                    }
                />

                {payment ? (
                    <div
                        role="status"
                        className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                            paymentMessages[payment].tone === "good"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                    >
                        {paymentMessages[payment].tone === "good" ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        {paymentMessages[payment].text}
                    </div>
                ) : null}

                <InterviewAllowance />

                {interviews === null ? (
                    <div className="flex min-h-60 items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
                    </div>
                ) : interviews.length === 0 ? (
                    <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                        <p className="text-sm text-slate-600">
                            No mock interviews yet. Open a job and choose{" "}
                            <span className="font-semibold">Practise interview</span> to start one.
                        </p>
                    </div>
                ) : (
                    <ul className="grid gap-4 md:grid-cols-2">
                        {interviews.map((interview) => {
                            const score = interview.feedback?.totalScore;
                            return (
                                <li
                                    key={interview._id}
                                    className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-base font-semibold text-slate-900">{interview.role}</p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {interviewTypeLabel[interview.type]} · {interview.level}
                                                {interview.companyName ? ` · ${interview.companyName}` : ""} ·{" "}
                                                {dateFormate(interview.createdAt)}
                                            </p>
                                        </div>
                                        {interview.status === "completed" && typeof score === "number" ? (
                                            <span className="shrink-0 rounded-xl bg-violet-50 px-3 py-1.5 text-sm font-bold text-violet-800 ring-1 ring-inset ring-violet-100">
                                                {score}/100
                                            </span>
                                        ) : (
                                            <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-100">
                                                Not taken
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <Button asChild size="sm" variant={interview.status === "completed" ? "outline" : "default"}>
                                            <Link href={`/mock-interview/${interview._id}`}>
                                                {interview.status === "completed" ? "View feedback" : "Start interview"}
                                            </Link>
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            aria-label="Delete interview"
                                            onClick={() => remove(interview._id)}
                                        >
                                            <Trash2 className="h-4 w-4 text-slate-500" />
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </ContainerWrapper>
    );
};

export default Page;