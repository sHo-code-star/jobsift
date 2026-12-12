"use client";
import { useId } from "react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

type CustomInputProps = {
    id: string;
    label?: string;
    type: string;
    placeholder?: string;
    className?: string;
    name?: string;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    value?: string;
    defaultValue?: string;
    required?: boolean;
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
    autoCapitalize?: string;
    spellCheck?: boolean;
    /** Values offered as you type; any other text is still allowed. */
    suggestions?: readonly string[];
};

function CustomInput({ id, label, suggestions, ...props }: CustomInputProps) {
    const listId = `${useId()}-options`;
    return (
        <div className="grid gap-2 w-full">
            {label && (
                <Label htmlFor={id} className="text-sm font-medium">
                    {label}
                </Label>
            )}

            <Input
                id={id}
                className="border rounded-md p-2"
                list={suggestions?.length ? listId : undefined}
                autoComplete={suggestions?.length ? "off" : undefined}
                {...props}
            />
            {suggestions?.length ? (
                <datalist id={listId}>
                    {suggestions.map((option) => (
                        <option key={option} value={option} />
                    ))}
                </datalist>
            ) : null}
        </div>
    );
}

export default CustomInput;
