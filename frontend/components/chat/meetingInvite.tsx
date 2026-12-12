"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { API_BASE_URL } from "@/lib/api";
import { CalendarPlus, Clock3, ExternalLink, LoaderCircle, Video } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

export type Meeting = { url: string; startsAt: string; durationMinutes?: number; note?: string };

const inputClass =
    "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

// Default the picker to tomorrow at 11:00 in the recruiter's own time zone.
const defaultStart = () => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setHours(11, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Recruiter-only: schedule a video interview and send the invitation into the chat. */
export function MeetingInviteButton({ conversationId, candidateName }: { conversationId: string; candidateName?: string }) {
    const [open, setOpen] = useState(false);
    const [sending, setSending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const local = String(form.get("startsAt") ?? "");
        setSending(true);
        try {
            const res = await fetch(`${API_BASE_URL}/chat/conversations/${conversationId}/meeting`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    url: form.get("url"),
                    // The picker gives local time; send an exact moment so everyone sees their own time.
                    startsAt: local ? new Date(local).toISOString() : "",
                    durationMinutes: Number(form.get("durationMinutes")),
                    note: form.get("note"),
                }),
            });
            const result = await res.json().catch(() => null);
            if (!res.ok) throw new Error(result?.message || "Couldn't send the invitation");
            toast.success("Video interview invitation sent");
            setOpen(false);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSending(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" variant="outline" className="h-9 rounded-lg border-violet-200 px-3 text-xs font-semibold text-violet-700 hover:bg-violet-50" aria-label="Schedule a video interview">
                    <Video className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Video interview</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Schedule a video interview</DialogTitle>
                    <DialogDescription>
                        {candidateName ? `${candidateName} will` : "The candidate will"} get the invitation in this chat and a notification, with a button to join.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <label className="text-xs font-semibold text-slate-600">Date and time
                            <input type="datetime-local" name="startsAt" required defaultValue={defaultStart()} className={inputClass} />
                        </label>
                        <label className="text-xs font-semibold text-slate-600">Length
                            <select name="durationMinutes" defaultValue="30" className={inputClass}>
                                {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                            </select>
                        </label>
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-slate-600">Google Meet link
                            <input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} name="url" required placeholder="https://meet.google.com/abc-defg-hij" className={inputClass} />
                        </label>
                        <a href="https://meet.google.com/new" target="_blank" rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline">
                            Create a new Google Meet link <ExternalLink className="h-3 w-3" />
                        </a>
                        <span className="text-xs text-slate-400"> then copy it here. Zoom, Teams and Calendly links work too.</span>
                    </div>
                    <label className="block text-xs font-semibold text-slate-600">Message <span className="font-normal text-slate-400">(optional)</span>
                        <textarea name="note" maxLength={500} rows={2} placeholder="e.g. We'll talk about your portfolio and the role."
                            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
                    </label>
                    <Button type="submit" disabled={sending} className="h-10 w-full rounded-lg bg-violet-700 hover:bg-violet-800">
                        {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <><Video className="mr-1.5 h-4 w-4" />Send invitation</>}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}

const calendarLink = (meeting: Meeting, title: string) => {
    const start = new Date(meeting.startsAt);
    const end = new Date(start.getTime() + (meeting.durationMinutes ?? 30) * 60 * 1000);
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: title,
        dates: `${stamp(start)}/${stamp(end)}`,
        details: `${meeting.note ? `${meeting.note}\n\n` : ""}Join: ${meeting.url}`,
        location: meeting.url,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

/** The invitation as it appears in the chat, for both people. */
export function MeetingInviteCard({ meeting, own, jobTitle }: { meeting: Meeting; own: boolean; jobTitle?: string }) {
    const [now] = useState(() => Date.now());
    const start = new Date(meeting.startsAt);
    const ended = start.getTime() + (meeting.durationMinutes ?? 30) * 60 * 1000 < now;
    const title = `Video interview${jobTitle ? ` – ${jobTitle}` : ""}`;
    return (
        <div className={`w-[min(85vw,340px)] overflow-hidden rounded-2xl border bg-white text-slate-800 shadow-sm ${own ? "border-violet-200" : "border-slate-200"}`}>
            <div className="flex items-center gap-2 bg-violet-700 px-4 py-2.5 text-white">
                <Video className="h-4 w-4" />
                <p className="text-sm font-semibold">{own ? "You sent a video interview invite" : "Video interview invitation"}</p>
            </div>
            <div className="space-y-2 px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                    <Clock3 className="h-4 w-4 text-violet-700" />
                    {start.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    <span className="font-normal text-slate-500">· {meeting.durationMinutes ?? 30} min</span>
                </p>
                {meeting.note && <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{meeting.note}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                    {ended ? (
                        <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">This meeting has ended</span>
                    ) : (
                        <>
                            <a href={meeting.url} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800">
                                <Video className="h-3.5 w-3.5" /> Join meeting
                            </a>
                            <a href={calendarLink(meeting, title)} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-violet-200 hover:text-violet-700">
                                <CalendarPlus className="h-3.5 w-3.5" /> Add to calendar
                            </a>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
