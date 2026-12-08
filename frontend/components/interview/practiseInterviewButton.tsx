"use client";

import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/state/store";
import { Mic } from "lucide-react";
import Link from "next/link";

/** Shown on job pages to candidates only. */
const PractiseInterviewButton = ({ jobId }: { jobId: string }) => {
    const { user } = useAuthStore((state) => state);
    if (user?.role !== "candidate") return null;

    return (
        <Button asChild variant="outline">
            <Link href={`/mock-interview/new?jobId=${jobId}`}>
                <Mic className="mr-2 h-4 w-4" /> Practise interview
            </Link>
        </Button>
    );
};

export default PractiseInterviewButton;