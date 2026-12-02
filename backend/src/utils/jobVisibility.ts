export const publishedJobFilter = {
    status: "published",
    isPublished: true,
    isDraft: { $ne: true },
    isActive: true,
};

export function jobReviewStatus(job: { status?: unknown; isDraft?: unknown }) {
    return typeof job.status === "string" ? job.status : job.isDraft ? "draft" : "pending";
}