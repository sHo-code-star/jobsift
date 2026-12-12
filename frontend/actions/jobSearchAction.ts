"use server";
import { redirect } from "next/navigation";

export const jobSearchAction = async (formData: FormData) => {
    "use server";

    // "any" is the dropdowns' clear option: no filter.
    const field = (name: string) => {
        const value = formData.get(name);
        return value && value !== "any" ? value : undefined;
    };
    const title = field("title");
    const location = field("location");
    const jobCategory = field("jobCategory");
    const jobtype = field("jobType");
    const experienceLevel = field("experienceLevel");
    const employmentMode = field("employmentMode");

    const params = new URLSearchParams({ page: "1" });
    if (title) params.append("title", String(title).toLowerCase());
    if (location) params.append("location", String(location).toLowerCase());
    if (jobCategory)
        params.append("jobCategory", String(jobCategory).toLowerCase());
    if (jobtype) params.append("jobType", String(jobtype).toLowerCase());
    if (experienceLevel)
        params.append("experienceLevel", String(experienceLevel).toLowerCase());

    if (employmentMode)
        params.append("employmentMode", String(employmentMode).toLowerCase());

    // Redirect
    redirect(`/find-jobs?${params.toString()}`);
};