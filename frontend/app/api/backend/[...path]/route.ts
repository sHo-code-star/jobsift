import { getBackendUrl } from "@/lib/backend";
import { visitorIp } from "@/lib/visitorIp";
import { frontendCookie } from "@/lib/authCookies";
import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Context = { params: Promise<{ path: string[] }> };

// Behind Hostinger's proxy the app sees its internal address, so compare the
// browser's Origin host with the public host the proxy forwarded as well.
function isSameSite(origin: string, request: NextRequest) {
    let originHost: string;
    try {
        originHost = new URL(origin).host.toLowerCase();
    } catch {
        return false;
    }
    const hosts = new Set<string>([request.nextUrl.host.toLowerCase()]);
    for (const header of ["x-forwarded-host", "host"]) {
        const value = request.headers.get(header);
        if (value) value.split(",").forEach((host) => hosts.add(host.trim().toLowerCase()));
    }
    for (const url of [process.env.FRONTEND_URL, process.env.NEXT_PUBLIC_SITE_URL, "https://jobsift.revexstudio.tech"]) {
        try {
            if (url) hosts.add(new URL(url).host.toLowerCase());
        } catch {
            // Ignore a malformed setting.
        }
    }
    return hosts.has(originHost);
}

async function forward(request: NextRequest, context: Context) {
    const { path } = await context.params;
    if (path.some((segment) => segment === "." || segment === "..")) {
        return Response.json({ success: false, message: "Invalid API path" }, { status: 400 });
    }
    const origin = request.headers.get("origin");
    if (!["GET", "HEAD"].includes(request.method) && origin && !isSameSite(origin, request)) {
        return Response.json({ success: false, message: "Request origin is not allowed" }, { status: 403 });
    }
    try {
        const url = new URL(getBackendUrl(path.map(encodeURIComponent).join("/")));
        if ((path[0] === "socket.io" || request.nextUrl.pathname.endsWith("/")) && !url.pathname.endsWith("/")) url.pathname += "/";
        url.search = request.nextUrl.search;
        const headers = new Headers();
        for (const name of ["accept", "content-type", "cookie", "authorization", "user-agent"]) {
            const value = request.headers.get(name);
            if (value) headers.set(name, value);
        }
        const ip = visitorIp(request.headers);
        if (ip) headers.set("x-jobsift-visitor-ip", ip);
        const upstream = await fetch(url, {
            method: request.method,
            headers,
            body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
            redirect: "manual",
            cache: "no-store",
            signal: AbortSignal.timeout(60000),
        });
        const responseHeaders = new Headers({ "Cache-Control": "private, no-store" });
        for (const name of ["content-type", "location"]) {
            const value = upstream.headers.get(name);
            if (value) responseHeaders.set(name, value);
        }
        for (const cookie of upstream.headers.getSetCookie()) {
            responseHeaders.append("Set-Cookie", frontendCookie(cookie));
        }
        return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    } catch (error) {
        console.error("[api] Backend request failed", { name: error instanceof Error ? error.name : "UnknownError" });
        return Response.json({ success: false, message: "The service is temporarily unavailable. Please try again." }, { status: 502 });
    }
}

export { forward as GET, forward as HEAD, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
