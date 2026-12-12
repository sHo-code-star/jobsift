"use client";

import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import MultipleSelector, { Option } from "@/components/ui/multiSelect";
import { formatTaxonomy, prettyName } from "@/utils/formateData";

/**
 * Pick skills from JobSift's list (the same one recruiters use for jobs), grouped by
 * field and searchable. A skill that isn't listed can still be added by typing it.
 */
export default function SkillPicker({ value, onChange }: { value: string[]; onChange: (skills: string[]) => void }) {
    const [options, setOptions] = useState<Option[]>([]);

    useEffect(() => {
        let active = true;
        fetch(`${API_BASE_URL}/skill/get-all-skills`, { credentials: "include" })
            .then((res) => res.json())
            .then((result) => { if (active) setOptions(formatTaxonomy(Array.isArray(result?.data) ? result.data : [])); })
            .catch(() => undefined);
        return () => { active = false; };
    }, []);

    const selected = useMemo<Option[]>(() => value.map((skill) => {
        const match = options.find((option) => option.value.toLowerCase() === skill.toLowerCase());
        return match ?? { value: skill, label: prettyName(skill) };
    }), [value, options]);

    return (
        <MultipleSelector
            defaultOptions={options}
            options={options}
            value={selected}
            groupBy="group"
            creatable
            hidePlaceholderWhenSelected
            maxSelected={40}
            placeholder="Search skills, e.g. React, Excel, Sales, Nursing"
            emptyIndicator={<p className="py-2 text-center text-sm text-slate-500">No match. Press Enter to add it as your own skill.</p>}
            onChange={(next) => onChange(next.map((option) => option.value))}
        />
    );
}
