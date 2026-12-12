"use client";

import { cn } from "@/lib/utils";
import { API_BASE_URL } from "@/lib/api";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Input } from "../ui/input";

type Suggestion = { value: string; count: number };

interface SuggestInputProps {
    /** Rendered icon element, e.g. <MapPin className="h-4 w-4" /> (server components can't pass component functions). */
    icon: React.ReactNode;
    name: string;
    placeholder: string;
    /** Which job field to suggest from. */
    field: "title" | "location";
    className?: string;
    type?: string;
    /** Built-in options matched from the first letter (e.g. Bangladesh districts), merged with live results. */
    localOptions?: { value: string; aliases?: string[] }[];
    /** Label shown beside a built-in option that has no jobs yet. */
    localLabel?: string;
}

/**
 * A search box that shows matching job titles or locations as the user types.
 * Requests are debounced, so the backend is only asked once the user pauses.
 */
const SuggestInput = ({ icon, name, placeholder, field, className, type = "text", localOptions, localLabel = "" }: SuggestInputProps) => {
    const [value, setValue] = useState("");
    const [remote, setRemote] = useState<Suggestion[]>([]);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const listId = useId();

    useEffect(() => {
        const query = value.trim();
        if (query.length < 2) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(
                    `${API_BASE_URL}/job/suggestions?field=${field}&q=${encodeURIComponent(query)}`,
                    { signal: controller.signal }
                );
                const data = await res.json();
                setRemote(Array.isArray(data?.data) ? data.data : []);
                setActive(-1);
            } catch {
                // Aborted or offline: keep the box usable without suggestions.
            }
        }, 300);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [value, field]);

    useEffect(() => {
        const close = (event: MouseEvent) => {
            if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, []);

    // Live results (2+ letters) plus built-in options that start with what's typed (1+ letter).
    const suggestions = useMemo<Suggestion[]>(() => {
        const query = value.trim().toLowerCase();
        if (!query) return [];
        const merged = new Map<string, Suggestion>();
        if (query.length >= 2) {
            for (const item of remote) {
                if (!item.value.toLowerCase().includes(query)) continue; // stale result from an earlier query
                merged.set(item.value.toLowerCase(), item);
            }
        }
        const local: Suggestion[] = [];
        for (const option of localOptions ?? []) {
            const names = [option.value, ...(option.aliases ?? [])].map((n) => n.toLowerCase());
            const hit = names.some((n) => n.startsWith(query)
                // From 3 letters, also match a later word ("bazar" finds Cox's Bazar).
                || (query.length >= 3 && n.split(/[\s'-]+/).some((word) => word.startsWith(query))));
            if (!hit) continue;
            const key = option.value.toLowerCase();
            // "Dhaka, Bangladesh" from live jobs already covers the Dhaka district.
            const existing = merged.get(key)
                ?? [...merged.keys()].find((k) => names.includes(k.split(",")[0].trim()));
            if (existing) continue;
            local.push({ value: option.value, count: 0 });
        }
        const withJobs = [...merged.values()].sort((a, b) => b.count - a.count);
        local.sort((a, b) => a.value.localeCompare(b.value));
        return [...withJobs, ...local].slice(0, 40);
    }, [value, remote, localOptions]);

    const choose = (suggestion: Suggestion) => {
        setValue(suggestion.value);
        setOpen(false);
        setRemote([]);
    };

    const minLength = localOptions?.length ? 1 : 2;
    const showList = open && value.trim().length >= minLength && suggestions.length > 0;

    return (
        <div ref={wrapperRef} className="relative grid w-full max-w-sm items-center gap-1.5">
            <div className="relative flex items-center">
                <div className="absolute left-2.5 h-4 w-4 text-muted-foreground">
                    {icon}
                </div>
                <Input
                    type={type}
                    name={name}
                    value={value}
                    placeholder={placeholder}
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={showList}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    className={cn("w-full rounded-lg bg-background pl-8", className)}
                    onChange={(event) => {
                        setValue(event.target.value);
                        setActive(-1);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={(event) => {
                        if (!showList) return;
                        if (event.key === "ArrowDown") {
                            event.preventDefault();
                            setActive((index) => (index + 1) % suggestions.length);
                        } else if (event.key === "ArrowUp") {
                            event.preventDefault();
                            setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
                        } else if (event.key === "Enter" && active >= 0) {
                            event.preventDefault();
                            choose(suggestions[active]);
                        } else if (event.key === "Escape") {
                            setOpen(false);
                        }
                    }}
                />
            </div>
            {showList && (
                <ul
                    id={listId}
                    role="listbox"
                    className="absolute left-0 right-0 top-full z-50 mt-2 max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white py-1.5 text-left shadow-xl shadow-slate-900/10"
                >
                    {suggestions.map((suggestion, index) => (
                        <li
                            key={suggestion.value}
                            role="option"
                            aria-selected={index === active}
                            onMouseDown={(event) => {
                                event.preventDefault();
                                choose(suggestion);
                            }}
                            onMouseEnter={() => setActive(index)}
                            className={cn(
                                "flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-sm text-slate-700",
                                index === active && "bg-violet-50 text-violet-800"
                            )}
                        >
                            <span className="truncate">{suggestion.value}</span>
                            <span className="shrink-0 text-xs text-slate-400">
                                {suggestion.count > 0
                                    ? `${suggestion.count} ${suggestion.count === 1 ? "job" : "jobs"}`
                                    : localLabel}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default SuggestInput;
