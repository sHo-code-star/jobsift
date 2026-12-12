import cloudinary from "../config/cloudinary";

/**
 * Turns a stored Cloudinary resume address into a signed, 10-minute download link.
 * Free Cloudinary accounts block opening PDFs from the public address ("deny or ACL
 * failure"); a signed link through Cloudinary's API is always allowed.
 * Returns the original address for anything not stored on Cloudinary.
 */
export function signedResumeUrl(stored: string): string {
    let url: URL;
    try {
        url = new URL(stored);
    } catch {
        return stored;
    }
    if (url.hostname !== "res.cloudinary.com") return stored;

    // /<cloud>/<resource_type>/<type>/[v123/]<public_id>[.<ext>]
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts.length < 4) return stored;
    const [, resourceType, type, ...rest] = parts;
    if (/^v\d+$/.test(rest[0] ?? "")) rest.shift();
    const file = rest.join("/");
    if (!file || !["image", "raw", "video"].includes(resourceType)) return stored;

    // Raw files keep their extension in the public id; images and PDFs don't.
    const dot = file.lastIndexOf(".");
    const publicId = resourceType === "raw" || dot === -1 ? file : file.slice(0, dot);
    const format = resourceType === "raw" || dot === -1 ? "" : file.slice(dot + 1);

    return cloudinary.utils.private_download_url(publicId, format, {
        resource_type: resourceType,
        type,
        expires_at: Math.floor(Date.now() / 1000) + 10 * 60,
    });
}
