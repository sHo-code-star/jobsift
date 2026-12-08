"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { moderationRequest } from "@/lib/moderation";
import { useLiveUpdates } from "@/context/socketContext";

type Verification = { status: "unsubmitted" | "pending" | "verified" | "rejected"; reason?: string };

export default function RecruiterVerification() {
    const [verification, setVerification] = useState<Verification>();
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        void moderationRequest<{ data: Verification }>("/verification")
            .then(({ data }) => setVerification(data)).catch((err: Error) => setError(err.message));
    }, []);

    // The admin's decision arrives as a live notification; show the new status straight away.
    useLiveUpdates(["system"], () => {
        void moderationRequest<{ data: Verification }>("/verification")
            .then(({ data }) => setVerification(data)).catch(() => undefined);
    });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setSaving(true);
        try {
            const payload = Object.fromEntries(new FormData(event.currentTarget));
            const { data } = await moderationRequest<{ data: Verification }>("/verification", "PUT", payload);
            setVerification(data);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSaving(false);
        }
    }

    return <main className="mx-auto max-w-xl space-y-5 px-5 pb-12 pt-28">
        <h1 className="text-3xl font-semibold">Recruiter verification</h1>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {verification && <p className="capitalize">Status: {verification.status}</p>}
        {verification?.reason && <p>Review note: {verification.reason}</p>}
        {(verification?.status === "unsubmitted" || verification?.status === "rejected") && (
            <form className="space-y-4" onSubmit={submit}>
                <p>Submit your company TIN or trade licence number and your NID number for admin review.</p>
                <label className="block space-y-1">Company document
                    <select className="block w-full rounded-md border bg-background p-2" name="businessDocument">
                        <option value="tin">TIN</option><option value="trade-licence">Trade licence</option>
                    </select>
                </label>
                <label className="block space-y-1">Company document number
                    <input className="block w-full rounded-md border p-2" name="businessReference" autoComplete="off" required maxLength={80} />
                </label>
                <label className="block space-y-1">Your NID number
                    <input className="block w-full rounded-md border p-2" name="nid" autoComplete="off" required inputMode="numeric" pattern="[0-9]{10}|[0-9]{13}|[0-9]{17}" />
                </label>
                <Button type="submit" disabled={saving}>{saving ? "Submitting…" : "Submit for verification"}</Button>
            </form>
        )}
    </main>;
}