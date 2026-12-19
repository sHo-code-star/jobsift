"use client";

import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { BrainCircuit, Loader2, MessagesSquare, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import InterviewAccess from "../premium/interviewAccess";
import { usePremium } from "@/hooks/use-premium";
import { Interview, interviewTypeLabel } from "./types";

const typeOptions: {
    value: Interview["type"];
    description: string;
    icon: React.ElementType;
}[] = [
    { value: "technical", description: "Skills, tools and problem solving for this role.", icon: BrainCircuit },
    { value: "behavioural", description: "Teamwork, motivation and past experience.", icon: Users },
    { value: "mixed", description: "A balance of both, like most real interviews.", icon: MessagesSquare },
];

const amounts = [3, 5, 7, 10];

const InterviewSetupForm = ({ jobId }: { jobId: string }) => {
    const router = useRouter();
    const [type, setType] = useState<Interview["type"]>("mixed");
    const [amount, setAmount] = useState(5);
    const [loading, setLoading] = useState(false);
    const { access, refresh } = usePremium();
    const outOfInterviews = Boolean(access && access.interviews.usedThisMonth >= access.interviews.monthlyLimit);

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/interview/generate`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jobId, type, amount }),
            });
            const json = await res.json();
            if (!res.ok || !json?.success) {
                if (res.status === 402 || res.status === 429) refresh();
                toast.error(json?.message || "Could not prepare the interview. Please try again.");
                setLoading(false);
                return;
            }
            router.push(`/mock-interview/${json.data._id}`);
        } catch {
            toast.error("Could not reach the interview service.");
            setLoading(false);
        }
    };

    return (
        <div className="space-y-5">
        <InterviewAccess access={access} />
        {access === undefined ? (
            <div className="flex min-h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
        ) : !access?.interviews.active ? null : (
        <form onSubmit={onSubmit} className="space-y-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <fieldset>
                <legend className="text-sm font-semibold text-slate-900">Interview focus</legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {typeOptions.map(({ value, description, icon: Icon }) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={type === value}
                            onClick={() => setType(value)}
                            className={`flex h-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                                type === value
                                    ? "border-violet-300 bg-violet-50/70 ring-2 ring-violet-100"
                                    : "border-slate-200 bg-white hover:border-violet-200"
                            }`}
                        >
                            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
                            <span>
                                <span className="block text-sm font-semibold text-slate-900">{interviewTypeLabel[value]}</span>
                                <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
                            </span>
                        </button>
                    ))}
                </div>
            </fieldset>

            <fieldset>
                <legend className="text-sm font-semibold text-slate-900">Number of questions</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                    {amounts.map((value) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={amount === value}
                            onClick={() => setAmount(value)}
                            className={`h-10 min-w-14 rounded-xl border px-4 text-sm font-semibold transition ${
                                amount === value
                                    ? "border-violet-300 bg-violet-50 text-violet-800 ring-2 ring-violet-100"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-violet-200"
                            }`}
                        >
                            {value}
                        </button>
                    ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">About {amount * 2} minutes. You will need a microphone.</p>
            </fieldset>

            {outOfInterviews ? (
                <p className="text-sm text-amber-700">
                    You have used this month&apos;s fair-use limit of interviews. It resets on the 1st of next month.
                </p>
            ) : null}
            <Button type="submit" size="lg" disabled={loading || outOfInterviews}>
                {loading ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing questions…
                    </>
                ) : (
                    "Prepare interview"
                )}
            </Button>
        </form>
        )}
        </div>
    );
};

export default InterviewSetupForm;