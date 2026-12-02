"use client";

import signInAction from "@/actions/signInAction";
import Link from "next/link";
import { useActionState } from "react";
import CustomInput from "./customInput";
import SubmitButton from "./submitButton";

const SigninForm = ({ next }: { next?: string }) => {
    const [state, action, pending] = useActionState(signInAction, { message: "" });

    return (
        <div className="w-full max-w-md">
            <div>
                <p className="text-sm font-semibold text-violet-700">Welcome back</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                    Sign in to JobSift
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                    Pick up where you left off and keep your next move on track.
                </p>
            </div>
            <form className="mt-7 w-full" action={action}>
                {next && <input type="hidden" name="next" value={next} />}
                <div className="grid gap-5">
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
                        placeholder="Enter your password"
                        className="h-11 rounded-xl border-slate-200 bg-slate-50 px-3.5 text-sm focus-visible:bg-white"
                    />

                    <div className="-mt-1 flex justify-end">
                        <Link
                            href="/forgot-password"
                            className="text-sm font-semibold text-violet-700 transition-colors hover:text-violet-900 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    {state.message && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
                    <SubmitButton
                        label="Sign in"
                        pending={pending}
                        className="h-11 w-full rounded-xl text-sm font-semibold shadow-md shadow-violet-700/15"
                    />
                </div>
            </form>
            {/* Google login is temporarily disabled.
            <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                or continue with
                <span className="h-px flex-1 bg-slate-200" />
            </div>
            <SocialLoginButtons isLogIn={true} />
            */}
            <p className="mt-7 text-center text-sm text-slate-600">
                New to JobSift?{" "}
                <Link
                    href="/signup"
                    className="font-semibold text-violet-700 hover:text-violet-900 hover:underline"
                >
                    Create an account
                </Link>
            </p>
        </div>
    );
};

export default SigninForm;