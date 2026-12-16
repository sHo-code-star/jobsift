"use client";
import createUserAction from "@/actions/createUserAction";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Label } from "../ui/label";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import CustomInput from "./customInput";
import SocialLoginButtons from "./socialLoginButtons";
import SubmitButton from "./submitButton";

const initialState = {
    success: false,
    message: "",
};

const SignupForm = () => {
    const [state, formAction, pending] = useActionState(
        createUserAction,
        initialState
    );

    const [role, setRole] = useState("candidate");

    useEffect(() => {
        if (state.success) {
            toast.success(state.message);
        } else if (state.message && !state.success) {
            toast.error(state.message);
        }
    }, [state]);

    return (
        <div className="w-full max-w-md">
            <div>
                <p className="text-sm font-semibold text-violet-700">
                    Get started
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                    Create your account
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                    Join JobSift and take the next step in your career.
                </p>
            </div>
            <form className="mt-6 w-full" action={formAction}>
                <div className="grid gap-4">
                    <div className="grid gap-2">
                        <p className="text-sm font-semibold text-slate-800">
                            I&apos;m joining as a
                        </p>
                        <RadioGroup
                            defaultValue="candidate"
                            name="role"
                            className="grid grid-cols-2 gap-3"
                            onValueChange={(value) => setRole(value)}
                            required
                        >
                            <div
                                className={`flex min-w-0 items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                                    role === "candidate"
                                        ? "border-violet-300 bg-violet-50"
                                        : "border-slate-200 bg-white"
                                }`}
                            >
                                <RadioGroupItem
                                    value="candidate"
                                    id="candidate"
                                    className="mt-0.5"
                                />
                                <div className="min-w-0">
                                    <Label
                                        htmlFor="candidate"
                                        className="cursor-pointer text-sm font-semibold text-slate-800"
                                    >
                                        Candidate
                                    </Label>
                                    <p className="mt-1 text-xs leading-4 text-slate-500">
                                        Find your next role
                                    </p>
                                </div>
                            </div>
                            <div
                                className={`flex min-w-0 items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                                    role === "recruiter"
                                        ? "border-violet-300 bg-violet-50"
                                        : "border-slate-200 bg-white"
                                }`}
                            >
                                <RadioGroupItem
                                    value="recruiter"
                                    id="recruiter"
                                    className="mt-0.5"
                                />
                                <div className="min-w-0">
                                    <Label
                                        htmlFor="recruiter"
                                        className="cursor-pointer text-sm font-semibold text-slate-800"
                                    >
                                        Recruiter
                                    </Label>
                                    <p className="mt-1 text-xs leading-4 text-slate-500">
                                        Find great candidates
                                    </p>
                                </div>
                            </div>
                        </RadioGroup>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <CustomInput
                            type="text"
                            id="full-name"
                            label="Full Name"
                            name="name"
                            placeholder="Your name"
                            className="h-11 rounded-xl border-slate-200 bg-slate-50 px-3.5 text-sm focus-visible:bg-white"
                        />
                        <CustomInput
                            type="email"
                            id="email"
                            label="Email"
                            name="email"
                            placeholder="you@example.com"
                            className="h-11 rounded-xl border-slate-200 bg-slate-50 px-3.5 text-sm focus-visible:bg-white"
                        />
                        <CustomInput
                            type="password"
                            id="password"
                            label="Password"
                            name="password"
                            placeholder="Create a password"
                            className="h-11 rounded-xl border-slate-200 bg-slate-50 px-3.5 text-sm focus-visible:bg-white"
                        />
                        <CustomInput
                            type="password"
                            id="confirm-pasword"
                            label="Confirm Password"
                            name="confirm-password"
                            placeholder="Re-enter your password"
                            className="h-11 rounded-xl border-slate-200 bg-slate-50 px-3.5 text-sm focus-visible:bg-white"
                        />
                    </div>

                    <div className="-mt-2 flex justify-end">
                        <Link
                            href="/forgot-password"
                            className="text-sm font-semibold text-violet-700 transition-colors hover:text-violet-900 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    {role === "recruiter" && (
                        <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4 sm:p-5">
                            <div className="mb-4">
                                <p className="text-sm font-semibold text-slate-900">Company details</p>
                                <p className="mt-1 text-xs leading-5 text-slate-500">Add your organization so candidates can recognize your opportunities.</p>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <CustomInput
                                    type="text"
                                    id="company-name"
                                    label="Company name"
                                    name="companyName"
                                    placeholder="e.g. Acme Inc."
                                    required
                                    className="h-11 rounded-xl border-slate-200 bg-white px-3.5 text-sm"
                                />
                                <CustomInput
                                    type="text" inputMode="url" autoCapitalize="none" spellCheck={false}
                                    id="company-website"
                                    label="Company website"
                                    name="companyWebsite"
                                    placeholder="example.com"
                                    className="h-11 rounded-xl border-slate-200 bg-white px-3.5 text-sm"
                                />
                                <CustomInput
                                    type="text"
                                    id="company-industry"
                                    label="Industry"
                                    name="companyIndustry"
                                    placeholder="e.g. Technology"
                                    className="h-11 rounded-xl border-slate-200 bg-white px-3.5 text-sm"
                                />
                                <CustomInput
                                    type="text"
                                    id="company-location"
                                    label="Company location"
                                    name="companyLocation"
                                    placeholder="City, country"
                                    className="h-11 rounded-xl border-slate-200 bg-white px-3.5 text-sm"
                                />
                            </div>
                        </div>
                    )}

                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                        <div className="mb-4">
                            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                <ShieldCheck className="h-4 w-4 text-violet-700" /> Legal documents
                                {role === "candidate" && <span className="text-xs font-normal text-slate-400">(optional)</span>}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                                {role === "recruiter"
                                    ? "Upload a photo ID and your company ID card (needed to post jobs and for your Verified badge). The trade licence is optional: it gets your company a Verified company badge."
                                    : "Optional now: you can explore JobSift without it, but you'll need a photo ID (KYC) before applying for jobs. Only JobSift admins can see your documents."}
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="identity-type" className="text-sm font-medium">ID type</Label>
                                <select
                                    id="identity-type"
                                    name="identityDocumentType"
                                    required={role === "recruiter"}
                                    defaultValue="nid"
                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                                >
                                    <option value="nid">National ID card (NID)</option>
                                    <option value="passport">Passport</option>
                                    <option value="driving-licence">Driving licence</option>
                                </select>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="identity-document" className="text-sm font-medium">ID document</Label>
                                <input
                                    id="identity-document"
                                    type="file"
                                    name="identityDocument"
                                    required={role === "recruiter"}
                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                    className="block w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:h-11 file:border-0 file:bg-violet-50 file:px-3 file:text-sm file:font-semibold file:text-violet-700"
                                />
                            </div>
                            {role === "recruiter" && (
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="company-id-card" className="text-sm font-medium">Company ID card</Label>
                                    <input
                                        id="company-id-card"
                                        type="file"
                                        name="companyIdCard"
                                        required
                                        accept="image/jpeg,image/png,image/webp,application/pdf"
                                        className="block w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:h-11 file:border-0 file:bg-violet-50 file:px-3 file:text-sm file:font-semibold file:text-violet-700"
                                    />
                                    <p className="text-xs leading-5 text-slate-500">The staff ID card your company gave you.</p>
                                </div>
                            )}
                            {role === "recruiter" && (
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="trade-licence" className="text-sm font-medium">Trade licence <span className="font-normal text-slate-400">(optional)</span></Label>
                                    <input
                                        id="trade-licence"
                                        type="file"
                                        name="tradeLicence"
                                        accept="image/jpeg,image/png,image/webp,application/pdf"
                                        className="block w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:h-11 file:border-0 file:bg-violet-50 file:px-3 file:text-sm file:font-semibold file:text-violet-700"
                                    />
                                    <p className="flex items-start gap-1.5 text-xs leading-5 text-emerald-700">
                                        <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        Submit your company&apos;s trade licence to get a Verified company badge on your company profile and job posts. You can also add it later.
                                    </p>
                                </div>
                            )}
                        </div>
                        <p className="mt-3 text-[11px] text-slate-400">JPG, PNG, WebP or PDF, up to 5 MB each.</p>
                    </div>

                    <SubmitButton
                        label="Create account"
                        pending={pending}
                        className="mt-1 h-11 w-full rounded-xl text-sm font-semibold shadow-md shadow-violet-700/15"
                    />
                    <p className="text-center text-[11px] leading-5 text-slate-500">
                        By creating an account you agree to our{" "}
                        <Link href="/terms" className="font-medium text-violet-700 hover:underline">Terms &amp; Conditions</Link>{" "}
                        and{" "}
                        <Link href="/privacy" className="font-medium text-violet-700 hover:underline">Privacy Policy</Link>.
                    </p>
                </div>
            </form>
            {role === "candidate" && (
                <>
                    <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
                        <span className="h-px flex-1 bg-slate-200" />
                        or sign up with
                        <span className="h-px flex-1 bg-slate-200" />
                    </div>
                    <SocialLoginButtons isLogIn={false} role={role} />
                </>
            )}
            {role === "recruiter" && (
                <p className="text-center text-xs leading-5 text-slate-500">
                    Recruiter accounts need company details, so please use the form above to sign up.
                </p>
            )}
            <p className="mt-6 text-center text-sm text-slate-600">
                Already have an account?{" "}
                <Link
                    href="/login"
                    className="font-semibold text-violet-700 hover:text-violet-900 hover:underline"
                >
                    Sign in
                </Link>
            </p>
        </div>
    );
};

export default SignupForm;
