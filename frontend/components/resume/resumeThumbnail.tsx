"use client";

import FirstTemplate from "@/lib/resumeTemplates/firstTemplate";
import MinimalTemplate from "@/lib/resumeTemplates/minimalTemplate";
import ModernTemplate from "@/lib/resumeTemplates/modernTemplate";
import { ResumeDataTypes } from "@/state/store";
import { useEffect, useRef, useState } from "react";

// Templates are laid out on an A4 page at 96 dpi.
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;

/** A live, scaled-down first page of a saved resume, drawn with its own template. */
const ResumeThumbnail = ({ resume }: { resume: ResumeDataTypes }) => {
    const frameRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0);

    useEffect(() => {
        const frame = frameRef.current;
        if (!frame) return;
        const update = () => setScale(frame.clientWidth / PAGE_WIDTH);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(frame);
        return () => observer.disconnect();
    }, []);

    const Template =
        resume.templateId === "modern"
            ? ModernTemplate
            : resume.templateId === "minimal"
              ? MinimalTemplate
              : FirstTemplate;

    return (
        <div
            ref={frameRef}
            aria-hidden="true"
            className="pointer-events-none relative w-full select-none overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-slate-200"
            style={{ aspectRatio: `${PAGE_WIDTH} / ${PAGE_HEIGHT}` }}
        >
            {scale > 0 && (
                <div
                    className="absolute left-0 top-0 origin-top-left"
                    style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
                >
                    <Template data={resume} />
                </div>
            )}
        </div>
    );
};

export default ResumeThumbnail;