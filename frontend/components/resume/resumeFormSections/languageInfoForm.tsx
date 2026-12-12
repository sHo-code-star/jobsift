import CustomInput from "@/components/common/customInput";
import { Button } from "@/components/ui/button";
import { ResumeDataTypes, useResumeData, useSaveLoader } from "@/state/store";
import { debounce } from "@/utils/debounce";
import { saveResume } from "@/utils/saveResume";
import { Delete, Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";

const commonLanguages = [
    "Bangla", "English", "Hindi", "Urdu", "Arabic", "Chinese (Mandarin)", "Japanese",
    "Korean", "French", "German", "Spanish", "Malay", "Turkish",
];
const languageLevels = ["Native", "Fluent", "Professional", "Conversational", "Basic"];
// Older CVs stored other labels; show them as the closest level.
const levelOf = (value?: string) => {
    const text = (value ?? "").trim();
    if (languageLevels.includes(text)) return text;
    if (/native|bilingual/i.test(text)) return "Native";
    if (/working/i.test(text)) return "Professional";
    return "Professional";
};

const LanguageInfoForm = () => {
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

    const addLangues = () => {
        setResumeData({
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: [
                    ...(resumeData.languages?.langs ?? []),
                    {
                        title: "",
                        experience: "Professional",
                    },
                ],
            },
        });

        const updatedInfo = {
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: [
                    ...(resumeData.languages?.langs ?? []),
                    {
                        title: "",
                        experience: "Professional",
                    },
                ],
            },
        };

        debouncedSave(updatedInfo);
    };

    const updateLanguages = (
        i: number,
        e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>
    ) => {
        const { name, value } = e.target;

        const updatedLanguages = [...(resumeData.languages?.langs ?? [])];

        if (!updatedLanguages[i]) {
            updatedLanguages[i] = {
                title: "",
                experience: "Professional",
            };
        }

        if (name === "title" || name === "experience") {
            updatedLanguages[i][name as "title" | "experience"] = value;
        }

        setResumeData({
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: updatedLanguages,
            },
        });

        const updatedInfo = {
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: updatedLanguages,
            },
        };

        debouncedSave(updatedInfo);
    };

    const handleDeleteLanguages = (i: number) => {
        const updatedLn =
            resumeData.languages?.langs.filter((v, idx) => idx !== i) ?? [];
        setResumeData({
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: updatedLn,
            },
        });

        const updatedInfo = {
            ...resumeData,
            languages: {
                ...resumeData.languages,

                langs: updatedLn,
            },
        };

        debouncedSave(updatedInfo);
    };

    return (
        <>
            <div className="flex flex-col gap-3">
                {resumeData.languages?.langs.map((l, i) => (
                    <div key={i} className="flex items-end gap-2">
                        <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_220px]">
                            <CustomInput
                                label="Language"
                                id={`lang-${i}`}
                                type="text"
                                name="title"
                                placeholder="e.g. Bangla, English"
                                suggestions={commonLanguages}
                                onChange={(e) => updateLanguages(i, e)}
                                value={l.title}
                            />
                            <div>
                                <label htmlFor={`lang-level-${i}`} className="mb-2 block text-sm font-medium text-foreground">
                                    Level
                                </label>
                                <select
                                    id={`lang-level-${i}`}
                                    name="experience"
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                    onChange={(e) => updateLanguages(i, e)}
                                    value={levelOf(l.experience)}
                                >
                                    {languageLevels.map((level) => <option key={level} value={level}>{level}</option>)}
                                </select>
                            </div>
                        </div>
                        <Button
                            variant="destructive"
                            className="cursor-pointer"
                            aria-label="Remove language"
                            onClick={() => handleDeleteLanguages(i)}
                        >
                            <Delete />
                        </Button>
                    </div>
                ))}
            </div>

            <div>
                <div className="flex items-end gap-3">
                    <Button
                        onClick={addLangues}
                        variant="outline"
                        className="mt-4 cursor-pointer"
                    >
                        <Plus /> Add Language
                    </Button>
                </div>
            </div>
        </>
    );
};

export default LanguageInfoForm;
