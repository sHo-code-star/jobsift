"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, FileArchive, FileImage, FileSpreadsheet, FileText, LoaderCircle, Paperclip } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

export type Attachment = { name: string; size?: number; mimeType?: string; resourceType?: string };

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.webp,.zip";

const sizeOf = (bytes?: number) => !bytes ? "" : bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function FileIcon({ attachment }: { attachment: Attachment }) {
    const name = attachment.name.toLowerCase();
    if (attachment.mimeType?.startsWith("image/")) return <FileImage className="h-5 w-5" />;
    if (/\.(xlsx?|csv)$/.test(name)) return <FileSpreadsheet className="h-5 w-5" />;
    if (name.endsWith(".zip")) return <FileArchive className="h-5 w-5" />;
    return <FileText className="h-5 w-5" />;
}

/** Paperclip button: picks one file and sends it into the conversation. */
export function AttachFileButton<T>({ conversationId, disabled, onSent }: {
    conversationId: string;
    disabled?: boolean;
    onSent: (message: T) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const send = async (file: File) => {
        if (file.size > MAX_SIZE) {
            toast.error("Files must be 10 MB or smaller.");
            return;
        }
        setUploading(true);
        try {
            const body = new FormData();
            body.append("file", file);
            const res = await fetch(`${API_BASE_URL}/chat/conversations/${conversationId}/files`, {
                method: "POST",
                credentials: "include",
                body,
            });
            const result = await res.json().catch(() => null);
            if (!res.ok || !result?.success) {
                toast.error(result?.message || "Couldn’t send the file. Please try again.");
                return;
            }
            onSent(result.data as T);
        } catch {
            toast.error("Couldn’t send the file. Check your connection and try again.");
        } finally {
            setUploading(false);
        }
    };

    return (
        <>
            <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void send(file);
                }}
            />
            <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => inputRef.current?.click()}
                aria-label="Attach a file"
                title="Attach a file (PDF, Word, Excel, image… up to 10 MB)"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50"
            >
                {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            </button>
        </>
    );
}

/** A file inside the chat; the link only works for the two people in the conversation. */
export function ChatFileCard({ messageId, attachment, own, time }: {
    messageId: string;
    attachment: Attachment;
    own: boolean;
    time?: string;
}) {
    const extension = attachment.name.split(".").pop()?.toUpperCase();
    return (
        <a
            href={`${API_BASE_URL}/chat/messages/${messageId}/file`}
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex w-[min(85vw,320px)] items-center gap-3 rounded-2xl px-3.5 py-3 shadow-sm transition ${own ? "rounded-br-md bg-violet-700 text-white hover:bg-violet-800" : "rounded-bl-md border border-slate-200 bg-white text-slate-800 hover:border-violet-200"}`}
        >
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${own ? "bg-white/15" : "bg-violet-50 text-violet-700"}`}>
                <FileIcon attachment={attachment} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{attachment.name}</span>
                <span className={`mt-0.5 block text-xs ${own ? "text-violet-200" : "text-slate-500"}`}>
                    {[extension, sizeOf(attachment.size), time].filter(Boolean).join(" · ")}
                </span>
            </span>
            <Download className={`h-4 w-4 shrink-0 ${own ? "text-violet-200" : "text-slate-400 group-hover:text-violet-700"}`} />
        </a>
    );
}
