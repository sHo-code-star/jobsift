/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { API_BASE_URL } from "@/lib/api";
import { useAuthStore } from "@/state/store";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "./button";

type BookMarkButtonProps = {
    jobId: string;
    className?: string;
};

// A saved entry's jobId can arrive as a string, an ObjectId or a populated job.
const savedJobId = (item: any) => String(item?.jobId?._id ?? item?.jobId ?? "");

const BookMarkButton = ({ jobId, className = "float-right" }: BookMarkButtonProps) => {
    const { user, setAuth } = useAuthStore((state) => state);
    const [isBookmarked, setIsBookmarked] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (user?.savedJobs?.some((item: any) => savedJobId(item) === String(jobId))) {
            setIsBookmarked(true);
        } else {
            setIsBookmarked(false);
        }
    }, [user, jobId]);

    const handleToggleBookmark = async () => {
        if (!user) {
            toast.error("Please log in to save this job");
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(
                `${API_BASE_URL}/job/bookmark/${jobId}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                }
            );

            if (!res.ok) {
                const failure = await res.json().catch(() => null);
                return toast.error(failure?.message || "Couldn't update your saved jobs");
            }

            const data = await res.json();
            setIsBookmarked(data.data.isBookmarked);

            // Keep savedJobs as objects
            if (data.data.isBookmarked) {
                setAuth({
                    ...user,
                    savedJobs: [...(user?.savedJobs ?? []), { jobId }],
                });
            } else {
                setAuth({
                    ...user,
                    savedJobs: (user?.savedJobs ?? []).filter(
                        (item: any) => savedJobId(item) !== String(jobId)
                    ),
                });
            }

            toast.success(data.message);
        } catch (err: any) {
            console.error(err);
            toast.error(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Button
            variant={"outline"}
            className={className}
            onClick={handleToggleBookmark}
            disabled={loading}
            aria-label={isBookmarked ? "Remove saved job" : "Save job"}
            aria-pressed={isBookmarked}
        >
            {loading ? (
                <Bookmark className="animate-spin" />
            ) : isBookmarked ? (
                <BookmarkCheck className="text-primary" />
            ) : (
                <Bookmark />
            )}
        </Button>
    );
};

export default BookMarkButton;
