/** @type {import('next').NextConfig} */
const nextConfig = {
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
