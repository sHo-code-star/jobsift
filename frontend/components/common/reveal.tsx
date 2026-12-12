"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Fades its content up when it scrolls into view (once). Respects reduced-motion via CSS. */
export default function Reveal({ children, delay = 0, className, as: Tag = "div" }: {
    children: ReactNode;
    delay?: number;
    className?: string;
    as?: "div" | "li" | "section";
}) {
    const ref = useRef<HTMLElement | null>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;
        let done = false;
        let frame = 0;
        // Visible once it's on screen, or anywhere above it (e.g. after jumping to the bottom).
        const check = () => {
            frame = 0;
            if (done) return;
            if (node.getBoundingClientRect().top < window.innerHeight * 0.92) {
                done = true;
                setVisible(true);
                window.removeEventListener("scroll", onScroll);
                window.removeEventListener("resize", onScroll);
            }
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(check);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        onScroll();
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <Tag
            ref={ref as never}
            className={cn("reveal", visible && "is-visible", className)}
            style={{ ["--delay" as string]: `${delay}ms` }}
        >
            {children}
        </Tag>
    );
}
