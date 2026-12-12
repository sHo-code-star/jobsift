import CustomInput from "@/components/common/customInput";
import { Button } from "@/components/ui/button";
import { ResumeDataTypes, useResumeData, useSaveLoader } from "@/state/store";
import { debounce } from "@/utils/debounce";
import { saveResume } from "@/utils/saveResume";
import { Plus, Trash } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";

type Certification = ResumeDataTypes["certifications"]["items"][number];

const emptyCertification: Certification = { name: "", issuer: "", year: "", link: "" };

/** Certificates, licences and training courses (useful for every kind of job). */
const CertificationsInfoForm = () => {
    const resumeData = useResumeData((state) => state);
    const setResumeData = useResumeData((state) => state.setResumeData);
    const { setIsloading } = useSaveLoader((state) => state);
    const { resumeId } = useParams();

    const debouncedSave = useMemo(
        () => debounce(async (data: ResumeDataTypes) => {
            setIsloading(true);
            try {
                await saveResume(resumeId ?? "", data);
                toast.success("Resume Updated");
            } catch {
                toast.error("Error while saving");
            } finally {
                setIsloading(false);
            }
        }, 1500),
        [resumeId, setIsloading]
    );

    const section = resumeData.certifications ?? { title: "Certifications & training", items: [] };
    const items = section.items ?? [];

    const update = (nextItems: Certification[]) => {
        const updated = { ...resumeData, certifications: { ...section, items: nextItems } };
        setResumeData(updated);
        debouncedSave(updated);
    };

    const change = (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        update(items.map((item, i) => (i === index ? { ...item, [name]: value } : item)));
    };

    return (
        <>
            <div className="flex flex-col gap-3">
                {items.map((item, i) => (
                    <div key={i} className="flex items-start gap-2">
                        <div className="grid flex-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
                            <CustomInput type="text" id={`cert-name-${i}`} name="name" label="Certificate or course"
                                placeholder="e.g. IELTS 7.5, CCNA, Digital Marketing course"
                                value={item.name} onChange={(e) => change(i, e)} />
                            <CustomInput type="text" id={`cert-issuer-${i}`} name="issuer" label="Issued by"
                                placeholder="e.g. British Council, BITM, Coursera"
                                value={item.issuer} onChange={(e) => change(i, e)} />
                            <CustomInput type="text" id={`cert-year-${i}`} name="year" label="Year"
                                placeholder="e.g. 2025" value={item.year} onChange={(e) => change(i, e)} />
                            <CustomInput type="text" inputMode="url" autoCapitalize="none" spellCheck={false} id={`cert-link-${i}`} name="link" label="Credential link (optional)"
                                placeholder="https://..." value={item.link} onChange={(e) => change(i, e)} />
                        </div>
                        <Button onClick={() => update(items.filter((_, idx) => idx !== i))} variant="destructive" aria-label="Remove certificate">
                            <Trash />
                        </Button>
                    </div>
                ))}
            </div>
            <div className="mt-4">
                <Button onClick={() => update([...items, { ...emptyCertification }])} variant="outline" className="cursor-pointer">
                    <Plus />
                    Add certificate or training
                </Button>
            </div>
        </>
    );
};

export default CertificationsInfoForm;
