import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "./lib/backend";
import { frontendCookie, refreshedCookieHeader } from "./lib/authCookies";

const protectedRoutes = [
    "/build-resume", "/profile", "/post-job", "/edit-job", "/apply",
    "/suggested-jobs", "/analyze-resume", "/mock-interview", "/complete-profile", "/admin", "/recruiter-verification", "/verify-identity",
    "/checkout", "/learning/courses", "/learning/practice",
];

export default async function proxy(req: NextRequest) {
    const path = req.nextUrl.pathname;
    const protectedPage = protectedRoutes.some((route) => path === route || path.startsWith(`${route}/`));
    const authPage = path === "/login" || path === "/signup";
    if (!protectedPage && !authPage) return NextResponse.next();

    const requestHeaders = new Headers(req.headers);
    let updates: string[] = [];
    const respond = (destination?: string) => {
        const response = destination
            ? NextResponse.redirect(new URL(destination, req.url))
            : NextResponse.next({ request: { headers: requestHeaders } });
        for (const cookie of updates) response.headers.append("Set-Cookie", frontendCookie(cookie));
        return response;
    };
    const login = () => respond(`/login?next=${encodeURIComponent(path + req.nextUrl.search)}`);
    if (!req.cookies.has("accessToken") && !req.cookies.has("refreshToken")) {
        return protectedPage ? login() : respond();
    }

    try {
        const response = await fetch(getBackendUrl("/auth/check-auth"), {
            headers: { Cookie: req.headers.get("cookie") || "" },
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
        });
        updates = response.headers.getSetCookie();
        if (updates.length) {
            requestHeaders.set("cookie", refreshedCookieHeader(req.headers.get("cookie") || "", updates));
        }
        if (response.status === 401 || response.status === 403) return protectedPage ? login() : respond();
        if (!response.ok) throw new Error("Authentication service unavailable");
        const result = await response.json();
        if (!result?.success || !result.data?._id) throw new Error("Invalid authentication response");
        if (authPage) return respond(result.data.role === "admin" ? "/admin" : "/");
        if (path === "/admin" && result.data.role !== "admin") return respond("/");
        if (path === "/recruiter-verification" && result.data.role !== "recruiter") return respond("/");
        if ((path === "/post-job" || path.startsWith("/edit-job/")) && result.data.role !== "recruiter") return respond("/");
        if (/^\/profile\/[^/]+\/my-jobs(\/|$)/.test(path) && result.data.role !== "recruiter") return respond(`/profile/${result.data._id}`);
        if (path.startsWith("/apply/") && result.data.role !== "candidate") return respond("/find-jobs?page=1");
        if ((path === "/mock-interview" || path.startsWith("/mock-interview/")) && result.data.role !== "candidate") return respond("/");
        if (path === "/checkout" && result.data.role !== "candidate") return respond("/pricing");
        return respond();
    } catch {
        // An API outage is not evidence that the user has logged out.
        return new NextResponse("The account service is temporarily unavailable. Please reload in a moment.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        });
    }
}

export const config = {
    matcher: [
        "/login", "/signup", "/build-resume/:path*", "/profile/:path*",
        "/post-job/:path*", "/edit-job/:path*", "/apply/:path*",
        "/suggested-jobs/:path*", "/analyze-resume/:path*", "/mock-interview/:path*", "/complete-profile/:path*", "/admin", "/recruiter-verification", "/verify-identity",
        "/checkout", "/learning/courses/:path*", "/learning/practice",
    ],
};