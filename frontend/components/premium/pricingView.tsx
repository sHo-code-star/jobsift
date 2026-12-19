"use client";

import ContainerWrapper from "@/components/common/containerWrapper";
import { Button } from "@/components/ui/button";
import { usePremium } from "@/hooks/use-premium";
import { buyPlan, Plan, PlanId, taka } from "@/lib/premium";
import { useAuthStore } from "@/state/store";
import { fetcherClient } from "@/utils/fetcherClient";
import { Check, CheckCircle2, Crown, Loader2, QrCode, ShieldCheck, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import MyPlan from "./myPlan";

// Shown when SSLCommerz or our checkout sends the customer back here.
const returnMessages = {
    success: { good: true, text: "Payment received. Your plan is active now." },
    failed: { good: false, text: "The payment did not go through. You have not been charged." },
    cancelled: { good: false, text: "Payment cancelled. Nothing was charged." },
} as const;

const faqs = [
    { q: "How long does a plan last?", a: "Each plan opens its features for 30 days. Buying again before it ends adds another 30 days on top." },
    { q: "Does it renew by itself?", a: "No. Nothing is charged again unless you buy again." },
    { q: "How do I pay?", a: "Scan the QR code on the checkout page with your phone, or open the payment page and type the 8-digit code. You approve with a code we e-mail you." },
    { q: "Is there a limit?", a: "Fair use: up to 30 AI mock interviews and 100 AI practice sets a month, which is far more than most people use." },
];

const PricingView = () => {
    const router = useRouter();
    const role = useAuthStore((state) => state.user?.role);
    const { access } = usePremium();
    const [plans, setPlans] = useState<Plan[] | null>(null);
    const [paymentOff, setPaymentOff] = useState(false);
    const [buying, setBuying] = useState<PlanId | null>(null);
    const [highlight, setHighlight] = useState<PlanId | null>(null);
    const [returned, setReturned] = useState<keyof typeof returnMessages | null>(null);

    useEffect(() => {
        fetcherClient("/premium/plans").then((res) => {
            if (!res?.success) return setPlans([]);
            setPlans(res.data.plans as Plan[]);
            setPaymentOff(res.data.paymentMode === "off");
        });
        const params = new URLSearchParams(window.location.search);
        const result = params.get("payment");
        const plan = params.get("plan") as PlanId | null;
        if (result && result in returnMessages) window.history.replaceState(null, "", window.location.pathname);
        // Shown on the next tick, after the page has rendered once.
        const timer = window.setTimeout(() => {
            if (plan) setHighlight(plan);
            if (result && result in returnMessages) setReturned(result as keyof typeof returnMessages);
        }, 0);
        return () => window.clearTimeout(timer);
    }, []);

    const buy = async (plan: PlanId) => {
        if (!role) {
            router.push(`/login?next=${encodeURIComponent(`/pricing?plan=${plan}`)}`);
            return;
        }
        setBuying(plan);
        const error = await buyPlan(plan);
        if (error) {
            toast.error(error);
            setBuying(null);
        }
    };

    const owns = (plan: Plan) => Boolean(access && plan.features.every((feature) => access[feature].active));
    const notCandidate = Boolean(role && role !== "candidate");

    return (
        <main className="min-h-screen bg-[#f7f8fc] pb-16 text-slate-900">
            <section className="border-b border-violet-100 bg-[#f4f5ff] pt-28 sm:pt-32">
                <ContainerWrapper>
                    <div className="mx-auto max-w-2xl pb-10 pt-3 text-center sm:pb-12">
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
                            <Crown className="h-3.5 w-3.5" /> JobSift Pro
                        </p>
                        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Get ready for the job, not just the application</h1>
                        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                            Finding jobs, applying and match scores stay free. Pro adds AI interview practice and learning for 30 days at a time,
                            with no subscription.
                        </p>
                    </div>
                </ContainerWrapper>
            </section>

            <ContainerWrapper>
                <div className="mx-auto max-w-5xl space-y-10 pt-10">
                    {returned ? (
                        <div
                            role="status"
                            className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                                returnMessages[returned].good ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                        >
                            {returnMessages[returned].good ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                            {returnMessages[returned].text}
                        </div>
                    ) : null}

                    {notCandidate ? (
                        <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                            Pro plans are for job seekers. Recruiter and admin accounts keep every hiring feature for free.
                        </p>
                    ) : null}
                    {paymentOff ? (
                        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                            Payments are paused for maintenance. Please try again later.
                        </p>
                    ) : null}

                    {plans === null ? (
                        <div className="flex min-h-60 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div>
                    ) : (
                        <div className="grid gap-5 md:grid-cols-3">
                            {plans.map((plan) => {
                                const featured = plan.bestValue;
                                const picked = highlight === plan.id;
                                return (
                                    <article
                                        key={plan.id}
                                        className={`relative flex flex-col rounded-3xl border bg-white p-6 shadow-sm ${
                                            featured ? "border-violet-300 shadow-violet-900/10 ring-2 ring-violet-200" : picked ? "border-violet-300" : "border-slate-200"
                                        }`}
                                    >
                                        {featured ? (
                                            <span className="absolute -top-3 left-6 rounded-full bg-violet-700 px-3 py-1 text-xs font-semibold text-white">Best value</span>
                                        ) : null}
                                        <h2 className="text-lg font-semibold">{plan.name}</h2>
                                        <p className="mt-1 min-h-10 text-sm text-slate-600">{plan.summary}</p>
                                        <p className="mt-5 flex items-baseline gap-1.5">
                                            <span className="text-4xl font-bold tracking-tight">{taka(plan.price)}</span>
                                            <span className="text-sm text-slate-500">/ 30 days</span>
                                        </p>
                                        <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
                                            {plan.highlights.map((item) => (
                                                <li key={item} className="flex items-start gap-2">
                                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {item}
                                                </li>
                                            ))}
                                        </ul>
                                        <Button
                                            className="mt-6 w-full"
                                            variant={featured ? "default" : "outline"}
                                            disabled={notCandidate || paymentOff || buying !== null}
                                            onClick={() => buy(plan.id)}
                                        >
                                            {buying === plan.id ? (
                                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening checkout…</>
                                            ) : owns(plan) ? (
                                                "Add 30 more days"
                                            ) : (
                                                `Get ${plan.name}`
                                            )}
                                        </Button>
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
                        <span className="inline-flex items-center gap-1.5"><QrCode className="h-4 w-4 text-violet-700" /> Pay by scanning a QR code</span>
                        <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-violet-700" /> Approved with a one-time e-mail code</span>
                        <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-violet-700" /> No automatic renewal</span>
                    </div>

                    {access ? (
                        <section className="space-y-4">
                            <h2 className="text-lg font-semibold">Your plan</h2>
                            <MyPlan access={access} />
                        </section>
                    ) : null}

                    <section>
                        <h2 className="text-lg font-semibold">Questions</h2>
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                            {faqs.map((faq) => (
                                <div key={faq.q} className="rounded-2xl border border-slate-200 bg-white p-5">
                                    <p className="font-semibold text-slate-900">{faq.q}</p>
                                    <p className="mt-1.5 text-sm leading-6 text-slate-600">{faq.a}</p>
                                </div>
                            ))}
                        </div>
                        <p className="mt-6 text-center text-sm text-slate-500">
                            Finding jobs, match scores, applying and the resume tools are always free.{" "}
                            <Link href="/learning" className="font-medium text-violet-700 hover:underline">See the free learning materials</Link>
                        </p>
                    </section>
                </div>
            </ContainerWrapper>
        </main>
    );
};

export default PricingView;
