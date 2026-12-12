"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { useAuthStore } from "@/state/store";

const topics = ["General question", "Help with my account", "Recruiting on JobSift", "Report a problem", "Partnership"];
const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

export default function ContactForm() {
    const user = useAuthStore((state) => state.user);
    const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
    const [error, setError] = useState("");
    const [length, setLength] = useState(0);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setStatus("sending");
        const body = Object.fromEntries(new FormData(event.currentTarget).entries());
        try {
            const res = await fetch(`${API_BASE_URL}/contact`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const result = await res.json().catch(() => null);
            if (!res.ok || !result?.success) throw new Error(result?.message || "Your message couldn't be sent. Please try again.");
            setStatus("sent");
        } catch (sendError) {
            setError((sendError as Error).message);
            setStatus("idle");
        }
    }

    if (status === "sent") {
        return (
            <div className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <p className="mt-3 font-semibold text-emerald-900">Message sent</p>
                <p className="mt-1 text-sm text-emerald-800">Thanks for getting in touch. We&apos;ll reply to your email soon.</p>
                <button type="button" onClick={() => { setStatus("idle"); setLength(0); }} className="mt-4 text-sm font-semibold text-emerald-800 hover:underline">
                    Send another message
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-800">
                    Your name
                    <input name="name" required maxLength={100} defaultValue={user?.name ?? ""} placeholder="e.g. Nusrat Jahan" className={`${fieldClass} h-11`} />
                </label>
                <label className="block text-sm font-medium text-slate-800">
                    Email
                    <input name="email" type="email" required maxLength={200} defaultValue={user?.email ?? ""} placeholder="you@example.com" className={`${fieldClass} h-11`} />
                </label>
            </div>
            <label className="block text-sm font-medium text-slate-800">
                Topic
                <select name="topic" defaultValue={topics[0]} className={`${fieldClass} h-11`}>
                    {topics.map((topic) => <option key={topic}>{topic}</option>)}
                </select>
            </label>
            <label className="block text-sm font-medium text-slate-800">
                Message
                <textarea
                    name="message"
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={6}
                    onChange={(event) => setLength(event.target.value.length)}
                    placeholder="How can we help?"
                    className={`${fieldClass} resize-y py-3 leading-6`}
                />
                <span className="mt-1 block text-right text-xs font-normal text-slate-400">{length}/3000</span>
            </label>
            {/* Hidden from people; bots fill it in. */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={status === "sending"} className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60">
                {status === "sending" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {status === "sending" ? "Sending…" : "Send message"}
            </button>
        </form>
    );
}
