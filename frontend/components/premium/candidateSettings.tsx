"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { usePremium } from "@/hooks/use-premium";
import { sendJson } from "@/lib/premium";
import { fetcherClient } from "@/utils/fetcherClient";
import { BellRing, Crown } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import MyPlan from "./myPlan";

const cardClass = "max-w-3xl rounded-2xl border-slate-200 shadow-sm shadow-slate-900/[0.03]";

function Heading({ icon: Icon, tone, title, text }: { icon: React.ElementType; tone: string; title: string; text: string }) {
    return (
        <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></div>
            <div>
                <CardTitle className="text-base">{title}</CardTitle>
                <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
        </div>
    );
}

/** "My plan" and job alert e-mails, on the candidate's settings page. */
const CandidateSettings = () => {
    const { access, isCandidate } = usePremium();
    const [emails, setEmails] = useState<boolean | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isCandidate) return;
        fetcherClient("/notification/job-alerts").then((res) => setEmails(res?.success ? Boolean(res.data.emails) : true));
    }, [isCandidate]);

    if (!isCandidate) return null;

    const toggle = async (value: boolean) => {
        setSaving(true);
        setEmails(value);
        const res = await sendJson("/notification/job-alerts", { emails: value }, "PATCH");
        if (res.ok) toast.success(value ? "Job alert e-mails are on" : "Job alert e-mails are off");
        else {
            setEmails(!value);
            toast.error(res.message || "Could not save the setting.");
        }
        setSaving(false);
    };

    return (
        <>
            <Card className={cardClass}>
                <CardHeader className="px-5 pb-3 sm:px-6">
                    <Heading icon={BellRing} tone="bg-violet-50 text-violet-700" title="Job alerts" text="We tell you when a newly approved job matches at least 60% of your profile." />
                </CardHeader>
                <CardContent className="space-y-3 px-5 pb-6 sm:px-6">
                    <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4">
                        <div>
                            <p className="text-sm font-semibold text-slate-900">Daily e-mail digest</p>
                            <p className="mt-0.5 text-sm text-slate-500">One e-mail each morning (9am) listing your new matches.</p>
                        </div>
                        <Switch checked={emails ?? true} disabled={emails === null || saving} onCheckedChange={toggle} aria-label="Daily job alert e-mails" />
                    </div>
                    <p className="text-xs text-slate-500">In-app notifications for new matches are always on and appear under the bell.</p>
                </CardContent>
            </Card>

            <Card className={cardClass}>
                <CardHeader className="px-5 pb-3 sm:px-6">
                    <Heading icon={Crown} tone="bg-amber-50 text-amber-700" title="My plan" text="Your JobSift Pro passes, this month's use and your payments." />
                </CardHeader>
                <CardContent className="px-5 pb-6 sm:px-6">
                    {access ? <MyPlan access={access} /> : <p className="text-sm text-slate-500">Loading…</p>}
                </CardContent>
            </Card>
        </>
    );
};

export default CandidateSettings;
