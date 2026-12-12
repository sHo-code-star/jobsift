/**
 * The visitor's address, as Hostinger's proxy reported it to this app.
 * Sent to the backend so its rate limit counts each visitor separately,
 * instead of counting every visitor as this one server.
 */
export function visitorIp(headers: Headers): string {
    const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const candidate = forwarded || headers.get("x-real-ip")?.trim() || "";
    // Only pass something that looks like an IPv4/IPv6 address.
    return /^[\da-f.:]{3,45}$/i.test(candidate) ? candidate : "";
}
