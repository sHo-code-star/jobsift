"use client";

import { PremiumAccess } from "@/lib/premium";
import { useAuthStore } from "@/state/store";
import { fetcherClient } from "@/utils/fetcherClient";
import { useCallback, useEffect, useState } from "react";

/**
 * The signed-in candidate's premium access. `access` is undefined while
 * loading and null for visitors, recruiters and admins.
 */
export function usePremium() {
    const user = useAuthStore((state) => state.user);
    const isCandidate = user?.role === "candidate";
    const [access, setAccess] = useState<PremiumAccess | null | undefined>(undefined);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        if (!isCandidate) return;
        let active = true;
        fetcherClient("/premium/me").then((res) => {
            if (active) setAccess(res?.success ? (res.data.access as PremiumAccess) : null);
        });
        return () => {
            active = false;
        };
    }, [isCandidate, version]);

    const refresh = useCallback(() => setVersion((value) => value + 1), []);
    return { access: isCandidate ? access : user === undefined ? undefined : null, isCandidate, signedIn: Boolean(user), refresh };
}
