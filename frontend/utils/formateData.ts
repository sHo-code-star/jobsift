import { Option } from "@/components/ui/multiSelect";

export const formatData = (data: any[]): Option[] => {
    return data.map((item) => ({
        id: item._id,
        label: item.name,
        value: item.name,
    }));
};

const SPECIAL_WORDS: Record<string, string> = {
    ai: "AI", ml: "ML", ui: "UI", ux: "UX", it: "IT", hr: "HR", qa: "QA", seo: "SEO", crm: "CRM",
    devops: "DevOps", sql: "SQL", aws: "AWS", rmg: "RMG", ngo: "NGO", api: "API", css: "CSS", html: "HTML",
};

/** "product-manager" → "Product manager", "ai" → "AI"; names that are already tidy stay as they are. */
export const prettyName = (name: string) => {
    if (/[A-Z]/.test(name)) return name;
    const words = name.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().split(" ");
    return words
        .map((word, index) => SPECIAL_WORDS[word] ?? (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
        .join(" ");
};

/** Skills and categories for the job form, sorted and grouped by field of work. */
type NamedItem = { _id?: string; name?: string; description?: unknown };

export const formatTaxonomy = (data: NamedItem[]): Option[] =>
    (Array.isArray(data) ? data : [])
        .filter((item): item is NamedItem & { _id: string; name: string } => Boolean(item?._id && item?.name))
        .map((item) => {
            const description = typeof item.description === "string" ? item.description : "";
            const group = description && description.length <= 40 ? description : "More";
            return { id: item._id, label: prettyName(item.name), value: prettyName(item.name), group };
        })
        .sort((a, b) => {
            // Named groups A–Z, then anything recruiters added, then the rest.
            const rank = (group: string) => (group === "More" ? 2 : group === "Added by recruiters" ? 1 : 0);
            const byGroup = rank(a.group) - rank(b.group) || a.group.localeCompare(b.group);
            return byGroup || a.label.localeCompare(b.label);
        });
