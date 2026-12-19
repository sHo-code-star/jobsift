"use client";

import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/state/store";
import { Crown, Mic } from "lucide-react";
import Link from "next/link";

/** Shown on job pages to candidates only. Mock interviews need Interview Pro or JobSift Pro. */
const PractiseInterviewButton = ({ jobId }: { jobId: string }) => {
    const { user } = useAuthStore((state) => state);
    if (user?.role !== "candidate") return null;

    return (
        <Button asChild variant="outline">
            <Link href={`/mock-interview/new?jobId=${jobId}`}>
                <Mic className="mr-2 h-4 w-4" /> Practise interview
                <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                    <Crown className="h-3 w-3" /> Pro
                </span>
            </Link>
        </Button>
    );
};

export default PractiseInterviewButton;