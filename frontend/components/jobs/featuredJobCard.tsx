/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { API_BASE_URL } from "@/lib/api";
import { useAuthStore } from "@/state/store";
import { dateFormate } from "@/utils/dateFormate";
import { formateCapitalized } from "@/utils/formateCapitalized";
import { hasSalary as hasSalaryRange, salaryFormat } from "@/utils/salaryFormat";
import CurrencyIcon from "../common/currencyIcon";
import {
    BriefcaseBusiness,
    CheckCircle2,
    Clock3,
    MapPin,
    Pen,
    Trash2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import BookMarkButton from "../ui/bookMarkButton";
import { Button } from "../ui/button";
import { Card, CardContent, CardTitle } from "../ui/card";
import RecruiterApplicantsDialog from "./recruiterApplicantsDialog";
import Tag from "./tag";
import JobMatchSummary from "./jobMatchSummary";
import TopCandidatesDialog from "./topCandidatesDialog";

const FeaturedJobCard = ({
    featuredJobs,
    isSuggested = false,
    isRecuiter = false,
    onDelete,
    cardClassName,
}: {
    featuredJobs: Record<string, any>;
    isSuggested?: boolean;
    isRecuiter?: boolean;
    onDelete?: (id: string) => void;
    cardClassName?: string;
}) => {
    const { user } = useAuthStore((state) => state);
    const owner = Boolean(user?._id && user._id === (featuredJobs?.recruiter?._id ?? featuredJobs?.recruiter));
    const managedJob = isRecuiter && owner;
    const salary = salaryFormat(featuredJobs?.salaryRange);
    const postedDate = featuredJobs?.openings ?? featuredJobs?.createdAt;
    const isExpired =
        !featuredJobs?.isActive ||
        Boolean(
            featuredJobs?.deadline &&
                new Date(featuredJobs.deadline) <= new Date()
        );
    const hasSalary = hasSalaryRange(featuredJobs?.salaryRange);

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this job?")) return;

        try {
            const res = await fetch(
                `${API_BASE_URL}/job/delete/${featuredJobs._id}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            if (!res.ok) throw new Error("Failed to delete job");

            toast.success("Job deleted successfully");

            onDelete?.(featuredJobs._id);
        } catch (err) {
            console.error(err);
            toast.error("Something went wrong");
        }
    };

    return (
        <Card
            className={`group overflow-hidden rounded-2xl py-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                cardClassName ?? ""
            }`}
        >
            <CardContent className="px-5 py-5 sm:px-6">
                <div className="flex items-start gap-4">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                        <BriefcaseBusiness
                            className="h-5 w-5"
                            aria-hidden="true"
                        />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <Link
                                    href={managedJob && featuredJobs.status !== "published" ? `/edit-job/${featuredJobs._id}` : `/job/${featuredJobs?._id}`}
                                    className="group/title"
                                >
                                    <CardTitle className="mb-1 line-clamp-2 text-base font-semibold leading-snug text-current transition-colors group-hover/title:text-violet-700 sm:text-lg">
                                        {featuredJobs?.title}
                                    </CardTitle>
                                </Link>
                                {typeof featuredJobs?.company === "object" &&
                                    featuredJobs.company?.name && (
                                        <p className="truncate text-sm font-medium text-slate-500">
                                            {featuredJobs.company.name}
                                        </p>
                                    )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                                {!managedJob && <BookMarkButton
                                    jobId={featuredJobs?._id}
                                    className="h-9 w-9 rounded-lg border-slate-200 bg-white p-0 text-slate-500 shadow-none hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                                />}
                                {owner && (
                                        <>
                                            <Link
                                                href={`/edit-job/${featuredJobs?._id}`}
                                            >
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    aria-label="Edit job"
                                                    className="h-9 w-9 rounded-lg border-slate-200 bg-white p-0 text-slate-600 shadow-none hover:bg-slate-50"
                                                >
                                                    <Pen className="h-4 w-4" />
                                                </Button>
                                            </Link>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                aria-label="Delete job"
                                                className="h-9 w-9 rounded-lg p-0"
                                                onClick={handleDelete}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </>
                                    )}
                            </div>
                        </div>

                        {managedJob && featuredJobs.rejectionReason && (
                            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Review feedback: {featuredJobs.rejectionReason}</p>
                        )}
                        <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
                            {featuredJobs?.experienceLevel && (
                                <li className="flex items-center gap-2">
                                    <BriefcaseBusiness className="h-4 w-4 shrink-0 text-slate-400" />
                                    {formateCapitalized(
                                        featuredJobs?.experienceLevel
                                    )}
                                </li>
                            )}
                            {featuredJobs?.location && (
                                <li className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                                    {formateCapitalized(featuredJobs.location)}
                                </li>
                            )}

                            {postedDate && (
                                <li
                                    className={`flex items-center gap-2 ${
                                        isExpired ? "text-rose-600" : ""
                                    }`}
                                >
                                    <Clock3
                                        className={`h-4 w-4 shrink-0 ${
                                            isExpired
                                                ? "text-rose-500"
                                                : "text-slate-400"
                                        }`}
                                    />
                                    {isExpired
                                        ? "Expired"
                                        : dateFormate(postedDate)}
                                </li>
                            )}
                            {hasSalary && (
                                <li className="flex items-center gap-2 font-semibold text-slate-700">
                                    <CurrencyIcon currency={salary.currency} className="h-4 w-4 shrink-0 text-violet-600" />
                                    {salary.text}
                                </li>
                            )}
                        </ul>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                            <div className="flex flex-wrap items-center gap-2">
                                {featuredJobs?.jobType && (
                                    <Tag type={featuredJobs.jobType} />
                                )}
                                {featuredJobs?.employmentMode && (
                                    <Tag type={featuredJobs.employmentMode} />
                                )}
                            </div>
                            {managedJob && (featuredJobs?.status ?? "published") === "published" && (
                                <TopCandidatesDialog job={{ _id: featuredJobs._id, title: featuredJobs.title }} />
                            )}
                            {managedJob && (
                                <RecruiterApplicantsDialog
                                    job={{
                                        _id: featuredJobs._id,
                                        title: featuredJobs.title,
                                        applicants: featuredJobs.applicants ?? [],
                                    }}
                                />
                            )}
                        </div>
                        {isSuggested && featuredJobs?.matchReasons?.length > 0 && (
                            <ul className="mt-3 flex flex-wrap gap-2">
                                {featuredJobs.matchReasons.map((reason: string, index: number) => (
                                    <li
                                        key={`${reason}-${index}`}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50/60 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                                    >
                                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                                        {reason}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {typeof featuredJobs.matchPercent === "number" && (
                            <div className="mt-3"><JobMatchSummary match={featuredJobs} compact /></div>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default FeaturedJobCard;