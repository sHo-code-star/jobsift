export const publishedJobFilter = {
    status: "published",
    isPublished: true,
    isDraft: { $ne: true },
    isActive: true,
};

// Published jobs whose deadline hasn't passed. Built per request so "now" is current.
export function openJobFilter() {
    return {
        ...publishedJobFilter,
        $and: [{ $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gt: new Date() } }] }],
    };
}

export function jobReviewStatus(job: { status?: unknown; isDraft?: unknown }) {
    return typeof job.status === "string" ? job.status : job.isDraft ? "draft" : "pending";
}