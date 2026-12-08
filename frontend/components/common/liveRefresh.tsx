"use client";

import { useLiveUpdates } from "@/context/socketContext";
import { useRouter } from "next/navigation";

/**
 * Drop into a server-rendered page to re-render it when a matching live
 * notification arrives (for example an application status change).
 */
const LiveRefresh = ({ types }: { types: string[] }) => {
    const router = useRouter();
    useLiveUpdates(types, () => router.refresh());
    return null;
};

export default LiveRefresh;