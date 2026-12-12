/**
 * Accepts the way people actually type links: "linkedin.com/company/x",
 * "www.site.com.bd" or a full "https://..." address. Adds https:// when no
 * scheme is given and returns the normalised URL, or null if it isn't a web link.
 */
export const toWebUrl = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    let text = value.trim();
    if (!text) return null;
    if (text.startsWith("//")) text = `https:${text}`;
    if (!/^[a-z][a-z\d+.-]*:\/\//i.test(text)) text = `https://${text}`;
    try {
        const url = new URL(text);
        if (!["http:", "https:"].includes(url.protocol)) return null;
        // A real host has a dot (example.com) and no spaces; "localhost" is fine for testing.
        if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
        return url.toString();
    } catch {
        return null;
    }
};
