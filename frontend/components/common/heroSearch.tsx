import { jobSearchAction } from "@/actions/jobSearchAction";
import { fetcherSever } from "@/utils/fetcherSever";
import { formateSelectValues } from "@/utils/formateSelectValues";
import { BriefcaseBusiness, MapPin, SearchIcon } from "lucide-react";
import { Button } from "../ui/button";
import CustomSelect, { SelectOption } from "./customSelect";
import IconInput from "./iconInput";

type searchFormProps = {
    showCategory?: boolean;
};

type FilterOption = { value: string; label?: string; count: number };
type FilterOptions = {
    jobTypes?: FilterOption[];
    experienceLevels?: FilterOption[];
    categories?: FilterOption[];
};

// Used when the options request fails: every value the job form allows.
const fallbackJobTypes = ["full-time", "part-time", "contract", "internship"];
const fallbackLevels = ["entry", "mid", "senior", "lead"];

const pretty = (value: string) => {
    const text = value.replace(/[-_]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
};

const withAny = (
    anyLabel: string,
    options: FilterOption[] | undefined,
    fallback: string[],
    label: (value: string) => string
): SelectOption[] => [
    { value: "any", label: anyLabel },
    ...(options?.length
        ? options.map((o) => ({ value: o.value, label: `${label(o.value)} (${o.count})` }))
        : fallback.map((value) => ({ value, label: label(value) }))),
];

const HeroSearch = async ({ showCategory }: searchFormProps) => {
    const [optionsData, categoryData] = await Promise.all([
        fetcherSever("/job/filter-options"),
        showCategory ? fetcherSever("/job-category/get-all-categories") : null,
    ]);
    const filterOptions: FilterOptions = optionsData?.data ?? {};

    // Categories that have published jobs, with counts; all categories otherwise.
    const usedCategories = filterOptions.categories ?? [];
    const formattedCategries = [
        { value: "any", label: "Any category" },
        ...(usedCategories.length
            ? usedCategories.map((c) => ({
                  value: c.value,
                  label: `${pretty(c.label ?? "")} (${c.count})`,
              }))
            : (formateSelectValues(categoryData?.data) ?? []).map(
                  (c: Record<string, string>) => ({ ...c, label: pretty(c.label ?? "") })
              )),
    ];
    const jobTypeOptions = withAny("Any job type", filterOptions.jobTypes, fallbackJobTypes, pretty);
    const levelOptions = withAny(
        "Any level",
        filterOptions.experienceLevels,
        fallbackLevels,
        (value) => `${pretty(value)} level`
    );

    return (
        <form action={jobSearchAction}>
            <div className="flex items-stretch gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-xl shadow-violet-950/5 max-md:flex-col sm:px-5">
                <IconInput
                    Icon={SearchIcon}
                    type="search"
                    name="title"
                    placeholder="Job title, keywords, or company"
                    className="border-none bg-white py-5 text-slate-900 shadow-none placeholder:text-slate-400"
                />
                <div className="hidden h-auto w-px bg-slate-200 md:block" />
                <IconInput
                    Icon={MapPin}
                    type="text"
                    name="location"
                    placeholder="Location"
                    className="border-none bg-white py-5 text-slate-900 shadow-none placeholder:text-slate-400"
                />
                {showCategory && (
                    <>
                        <div className="hidden h-auto w-px bg-slate-200 md:block" />
                        <IconInput
                            Icon={BriefcaseBusiness}
                            isSelect={true}
                            className="border-none bg-white py-5 text-slate-900 shadow-none"
                            selectValues={formattedCategries}
                        />
                    </>
                )}
                <div className="hidden h-auto w-px bg-slate-200 md:block" />

                <Button className="py-5">Find Jobs</Button>
            </div>
            <div className="mx-auto mt-4 flex max-w-[600px] items-center justify-center gap-2 max-md:flex-col md:gap-3">
                <CustomSelect
                    name="jobType"
                    placeholder="Job Type"
                    options={jobTypeOptions}
                    className="border-slate-200 bg-white text-slate-600"
                />

                <CustomSelect
                    name="experienceLevel"
                    placeholder="Experience Level"
                    options={levelOptions}
                    className="border-slate-200 bg-white text-slate-600"
                />
            </div>
        </form>
    );
};

export default HeroSearch;