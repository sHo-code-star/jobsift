import { fetcherSever } from "@/utils/fetcherSever";
import ContainerWrapper from "../common/containerWrapper";
import SectionHeading from "../common/sectionHeading";
import JobCategoryCard from "./jobCategoryCard";
import Reveal from "../common/reveal";

const JobCategories = async () => {
    // Categories that have open jobs, busiest first; the plain list if none do yet.
    const [optionsData, categoryData] = await Promise.all([
        fetcherSever("/job/filter-options"),
        fetcherSever(`/job-category/get-all-categories`),
    ]);
    const withJobs = ((optionsData?.data?.categories ?? []) as { value: string; label?: string; count: number }[])
        .filter((item) => item.label)
        .sort((a, b) => b.count - a.count)
        .slice(0, 9)
        .map((item) => ({ _id: item.value, name: item.label as string, count: item.count }));
    // Fill up to nine with other categories so the grid never looks empty.
    const others = ((categoryData?.data ?? []) as { _id: string; name: string }[])
        .filter((item) => !withJobs.some((used) => used._id === item._id));
    const categories: { _id: string; name: string; count?: number }[] = [...withJobs, ...others].slice(0, 9);

    return (
        <section className="relative overflow-hidden bg-white">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-200 to-transparent"
            />
            <ContainerWrapper>
                <div className="py-20 md:py-24">
                    <SectionHeading
                        title="Explore by category"
                        subHeading="Find opportunities in the fields where you want to grow."
                        tone="light"
                    />

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {categories.map((item, index) => (
                            <Reveal key={item._id} delay={(index % 3) * 80 + Math.floor(index / 3) * 60}>
                            <JobCategoryCard
                                href={`/category/${encodeURIComponent(item.name)}/?page=1&id=${item._id}`}
                                title={item.name}
                                count={item.count}
                            />
                            </Reveal>
                        ))}
                    </div>
                </div>
            </ContainerWrapper>
        </section>
    );
};

export default JobCategories;
