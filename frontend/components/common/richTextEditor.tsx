"use client";

import { cn } from "@/lib/utils";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";

export type RichTextEditorProps = {
    value: any;
    setValue: (value: any) => void;
    className?: string;
};

// Only what a job post or profile needs: headings, emphasis, lists and links.
const fullToolbarOptions = [
    [{ header: [2, 3, false] }],
    ["bold", "italic", "underline"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["blockquote", "link"],
    ["clean"],
];

const RichTextEditor = ({
    value,
    setValue,
    className,
}: RichTextEditorProps) => {
    return (
        <ReactQuill
            theme="snow"
            modules={{
                toolbar: fullToolbarOptions,
            }}
            value={value}
            onChange={setValue}
            className={cn("jobsift-editor", className)}
        />
    );
};

export default RichTextEditor;
