"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { useSocket } from "@/context/socketContext";
import { useAuthStore } from "@/state/store";

/**
 * Message icon in the navbar for recruiters and candidates. It appears once the
 * person has at least one conversation, with a count of unread messages.
 */
export default function MessagesNavButton() {
    const user = useAuthStore((state) => state.user);
    const { socket } = useSocket();
    const pathname = usePathname();
    const [state, setState] = useState({ conversations: 0, unread: 0 });
    const allowed = Boolean(user?._id) && (user?.role === "candidate" || user?.role === "recruiter");

    const load = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/chat/conversations`, { credentials: "include", cache: "no-store" });
            if (!res.ok) return;
            const result = await res.json();
            const list = Array.isArray(result?.data) ? result.data as { unreadCount?: number }[] : [];
            setState({ conversations: list.length, unread: list.reduce((sum, item) => sum + (item.unreadCount ?? 0), 0) });
        } catch {
            // Keep the last known state.
        }
    }, []);

    // Refresh on page changes (opening a chat marks it read).
    useEffect(() => {
        if (!allowed) return;
        const timer = setTimeout(() => void load(), 0);
        return () => clearTimeout(timer);
    }, [allowed, load, pathname]);

    // The chat screen says when it has marked messages as read.
    useEffect(() => {
        if (!allowed) return;
        const refresh = () => void load();
        window.addEventListener("jobsift:messages-read", refresh);
        return () => window.removeEventListener("jobsift:messages-read", refresh);
    }, [allowed, load]);

    // New messages arrive live.
    useEffect(() => {
        if (!allowed || !socket) return;
        const refresh = () => void load();
        socket.on("chat:message", refresh);
        socket.on("chat:conversation", refresh);
        return () => {
            socket.off("chat:message", refresh);
            socket.off("chat:conversation", refresh);
        };
    }, [allowed, socket, load]);

    if (!allowed || state.conversations === 0) return null;
    const { unread } = state;

    return (
        <Link
            href={`/profile/${user!._id}/messages`}
            aria-label={unread ? `Messages, ${unread} unread` : "Messages"}
            title="Messages"
            className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
        >
            <MessageCircle className="h-[18px] w-[18px]" />
            {unread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-violet-700 px-1 text-[10px] font-bold leading-none text-white">
                    {unread > 9 ? "9+" : unread}
                </span>
            )}
        </Link>
    );
}
