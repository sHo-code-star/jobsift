/** @type {import('next').NextConfig} */
const nextConfig = {
    experimental: {
        // Sign-up sends up to two 5 MB legal documents.
        serverActions: { bodySizeLimit: "12mb" },
        proxyClientMaxBodySize: "12mb",
    },
    images: {
        // Serve images directly; the host's server can't run the native image optimizer.
        unoptimized: true,
        remotePatterns: [
            {
                protocol: "https",
                hostname: "cdn.brandfetch.io",
            },
            {
                hostname: "localhost",
            },
            { protocol: "https", hostname: "placehold.co" },
            { protocol: "https", hostname: "res.cloudinary.com" },
        ],
    },
};

export default nextConfig;
