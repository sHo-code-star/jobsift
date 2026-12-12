import CustomInput from "@/components/common/customInput";
import { Button } from "@/components/ui/button";
import { ResumeDataTypes, useResumeData, useSaveLoader } from "@/state/store";
import { debounce } from "@/utils/debounce";
import { saveResume } from "@/utils/saveResume";
import { Plus, Trash } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";

const referenceRelationships = [
    "Former manager", "Current manager", "Thesis supervisor", "Course teacher",
    "Head of department", "Team lead", "Colleague", "Client", "Internship supervisor",
];

const ReferencesInfoForm = () => {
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

    const addReferences = () => {
        setResumeData({
            ...resumeData,
            references: {
                ...resumeData.references,
                items: [
                    ...resumeData.references.items,
                    {
                        name: "",
                        position: "",
                        institute: "",
                        relationship: "",
                        phone: "",
                        email: "",
                    },
                ],
            },
        });

        const updatedInfo = {
            ...resumeData,
            references: {
                ...resumeData.references,
                items: [
                    ...resumeData.references.items,
                    {
                        name: "",
                        position: "",
                        institute: "",
                        relationship: "",
                        phone: "",
                        email: "",
                    },
                ],
            },
        };

        debouncedSave(updatedInfo);
    };

    const handleReferences = (
        i: number,
        e: React.ChangeEvent<
            HTMLSelectElement | HTMLInputElement | HTMLButtonElement
        >
    ) => {
        const { name, value } = e.target;

        const updatedReferences = [...(resumeData.references.items ?? [])];

        if (!updatedReferences[i]) {
            updatedReferences[i] = {
                name: "",
                position: "",
                institute: "",
                relationship: "",
                phone: "",
                email: "",
            };
        }

        updatedReferences[i][name as "name"] = value;
        setResumeData({
            ...resumeData,
            references: {
                ...resumeData.references,
                items: updatedReferences,
            },
        });

        const updatedInfo = {
            ...resumeData,
            references: {
                ...resumeData.references,
                items: updatedReferences,
            },
        };

        debouncedSave(updatedInfo);
    };

    const handleDelete = (i: number) => {
        const updatetdReferences = [...(resumeData.references.items ?? [])];
        const filtered = updatetdReferences.filter((v, idx) => idx != i);
        setResumeData({
            ...resumeData,
            references: {
                ...resumeData.references,
                items: filtered,
            },
        });

        const updatedInfo = {
            ...resumeData,
            references: {
                ...resumeData.references,
                items: filtered,
            },
        };

        debouncedSave(updatedInfo);
    };

    return (
        <>
            <div className="flex flex-col gap-3">
                {resumeData.references.items.map((v, i) => (
                    <div key={i} className="flex items-start gap-2">
                        <div className="grid flex-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
                            <CustomInput type="text" id={`ref-name-${i}`} name="name" label="Name"
                                placeholder="e.g. Dr. Farhana Rahman" value={v.name ?? ""}
                                onChange={(e) => handleReferences(i, e)} />
                            <CustomInput type="text" id={`ref-position-${i}`} name="position" label="Designation"
                                placeholder="e.g. Associate Professor, HR Manager" value={v.position ?? ""}
                                onChange={(e) => handleReferences(i, e)} />
                            <CustomInput type="text" id={`ref-institute-${i}`} name="institute" label="Organization"
                                placeholder="e.g. Metropolitan University, BRAC Bank" value={v.institute ?? ""}
                                onChange={(e) => handleReferences(i, e)} />
                            <CustomInput type="text" id={`ref-relationship-${i}`} name="relationship" label="Relationship"
                                placeholder="e.g. Thesis supervisor, Former manager" value={v.relationship ?? ""}
                                suggestions={referenceRelationships}
                                onChange={(e) => handleReferences(i, e)} />
                            <CustomInput type="text" inputMode="tel" id={`ref-phone-${i}`} name="phone" label="Phone"
                                placeholder="e.g. 01712-345678" value={v.phone ?? ""}
                                onChange={(e) => handleReferences(i, e)} />
                            <CustomInput type="email" id={`ref-email-${i}`} name="email" label="Email"
                                placeholder="name@example.com" value={v.email ?? ""}
                                onChange={(e) => handleReferences(i, e)} />
                        </div>
                        <Button onClick={() => handleDelete(i)} variant="destructive" aria-label="Remove reference">
                            <Trash />
                        </Button>
                    </div>
                ))}
            </div>
            <div className="mt-4">
                <Button
                    onClick={addReferences}
                    variant="outline"
                    className="cursor-pointer"
                >
                    <Plus />
                    Add Reference
                </Button>
            </div>
        </>
    );
};

export default ReferencesInfoForm;
