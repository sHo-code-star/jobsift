import { Model, Types } from "mongoose";
import JobCategory from "../models/jobCategory.model";
import Skill from "../models/skill.model";
import customError from "../utils/customError";

/**
 * Categories for all kinds of work in Bangladesh and abroad, not just tech.
 * The group is kept in `description` so the job form can show the list in sections.
 */
export const defaultCategories: Record<string, string[]> = {
    "Business & management": ["Accounting & Finance", "Banking & Insurance", "Administration & Office", "Human Resources", "Management & Leadership", "Consulting", "Project Management", "Operations"],
    "Sales & marketing": ["Sales & Business Development", "Marketing & Advertising", "Digital Marketing", "Customer Service & Call Centre", "Public Relations & Communications", "Retail & Shop", "E-commerce"],
    "Technology": ["Software Development", "IT & Networking", "Data & Analytics", "Design & Creative", "Product Management", "Cyber Security", "Telecommunication"],
    "Engineering & industry": ["Civil Engineering & Construction", "Electrical & Electronics", "Mechanical Engineering", "Textile & Garments (RMG)", "Manufacturing & Production", "Quality Control & Assurance", "Supply Chain & Procurement", "Logistics & Transport", "Architecture & Interior"],
    "Health & science": ["Medical & Doctors", "Nursing & Healthcare", "Pharmaceutical", "Laboratory & Research", "Agriculture & Fisheries", "Environment & Sustainability"],
    "Education & public": ["Education & Teaching", "Training & Development", "NGO & Development", "Government & Public Sector", "Legal", "Security & Defence"],
    "Media & services": ["Media & Journalism", "Content & Writing", "Translation & Languages", "Hospitality, Hotel & Tourism", "Food & Restaurant", "Beauty & Fashion", "Real Estate", "Driving & Delivery", "Skilled Trades (Electrician, Plumber, Technician)", "Housekeeping & Cleaning", "Freelance & Remote"],
};

export const defaultSkills: Record<string, string[]> = {
    "Office & communication": ["Communication", "English (spoken & written)", "Bangla writing", "Microsoft Office", "Microsoft Excel", "Microsoft Word", "PowerPoint", "Google Workspace", "Typing (Bangla & English)", "Report writing", "Presentation", "Time management", "Teamwork", "Problem solving", "Leadership", "Negotiation", "Customer handling", "Data entry", "Email etiquette"],
    "Finance & accounting": ["Accounting", "Bookkeeping", "Tally", "QuickBooks", "Financial analysis", "Budgeting", "Taxation & VAT", "Auditing", "Payroll", "IFRS", "Banking operations", "Credit analysis"],
    "Sales & marketing": ["Sales", "B2B sales", "Field sales", "Lead generation", "Cold calling", "CRM", "Digital marketing", "Social media marketing", "Facebook ads", "Google Ads", "SEO", "Content marketing", "Copywriting", "Brand management", "Market research", "Event management"],
    "HR & admin": ["Recruitment", "Interviewing", "Employee relations", "Bangladesh Labour Law", "HRIS", "Training & development", "Office administration", "Procurement", "Inventory management", "Documentation"],
    "Design & media": ["Graphic design", "Adobe Photoshop", "Adobe Illustrator", "Canva", "Video editing", "Adobe Premiere Pro", "Photography", "UI/UX design", "Figma", "Motion graphics", "Content writing", "Journalism"],
    "Technology": ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "Java", "PHP", "Laravel", "SQL", "MongoDB", "Flutter", "Android", "Git", "Linux", "Networking", "Cloud (AWS / Azure)", "Data analysis", "Power BI", "Machine learning", "Cyber security", "IT support"],
    "Engineering & production": ["AutoCAD", "Revit", "Site supervision", "Estimation & costing", "Electrical wiring", "PLC", "Machine maintenance", "Quality control", "Lean manufacturing", "Merchandising", "Garment production", "Fabric knowledge", "Compliance (RMG)", "Health & safety", "Supply chain management", "Warehouse management"],
    "Health & care": ["Patient care", "Nursing", "First aid", "Pharmacy", "Medical records", "Lab testing", "Counselling", "Caregiving"],
    "Teaching & services": ["Teaching", "Lesson planning", "Tutoring", "Curriculum development", "Customer service", "Front desk", "Cooking", "Housekeeping", "Driving (licence)", "Delivery", "Security guard", "Electrician", "Plumbing", "Tailoring", "Beauty & makeup", "Translation"],
};

const keyOf = (name: string) => name.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type NamedModel = Model<{ name: string; description?: string | null }>;

async function addMissing(model: NamedModel, groups: Record<string, string[]>) {
    const existing = await model.find({}, { name: 1, description: 1 }).lean();
    const byKey = new Map(existing.map((item) => [keyOf(item.name), item]));
    const inserts: { name: string; description: string }[] = [];
    const labelGroups: { id: Types.ObjectId; group: string }[] = [];
    for (const [group, names] of Object.entries(groups)) {
        for (const name of names) {
            const found = byKey.get(keyOf(name));
            if (!found) {
                inserts.push({ name, description: group });
                byKey.set(keyOf(name), { name, description: group } as never);
            } else if (!found.description && (found as { _id?: Types.ObjectId })._id) {
                labelGroups.push({ id: (found as { _id: Types.ObjectId })._id, group });
            }
        }
    }
    if (inserts.length) await model.insertMany(inserts, { ordered: false }).catch(() => undefined);
    for (const { id, group } of labelGroups) await model.updateOne({ _id: id }, { description: group });
    return inserts.length;
}

/** Adds any missing default skills and categories. Safe to run on every start. */
export async function ensureDefaultTaxonomy() {
    const [skills, categories] = await Promise.all([
        addMissing(Skill as unknown as NamedModel, defaultSkills),
        addMissing(JobCategory as unknown as NamedModel, defaultCategories),
    ]);
    return { skills, categories };
}

/**
 * The job form sends ids for listed options and plain names for ones the recruiter typed.
 * Names are matched case-insensitively, or added so other recruiters can pick them too.
 */
export async function resolveNamedRefs(model: NamedModel, values: unknown, label: string) {
    if (!Array.isArray(values)) return [];
    const ids: Types.ObjectId[] = [];
    for (const raw of values.slice(0, 30)) {
        const value = typeof raw === "string" ? raw.trim() : typeof raw === "object" && raw && "_id" in raw ? String((raw as { _id: unknown })._id) : "";
        if (!value) continue;
        if (Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value)) {
            ids.push(new Types.ObjectId(value));
            continue;
        }
        const name = value.replace(/\s+/g, " ").slice(0, 60);
        if (name.length < 2) throw customError(400, `${label} "${name}" is too short`);
        const pattern = new RegExp(`^${escapeRegex(name).replace(/(?:\\-|_|\s)+/g, "[-_\\s]+")}$`, "i");
        const existing = await model.findOne({ name: pattern }, { _id: 1 }).lean();
        if (existing) {
            ids.push(existing._id as Types.ObjectId);
            continue;
        }
        const created = await model.create({ name, description: "Added by recruiters" }).catch(async () =>
            model.findOne({ name: pattern }, { _id: 1 }).lean()
        );
        if (created?._id) ids.push(created._id as Types.ObjectId);
    }
    return [...new Map(ids.map((id) => [String(id), id])).values()];
}
