import "@/app/globals.css";
import { Navbar } from "@/components/navigation/navbar";
import { Providers } from "@/utils/providers";
import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import { Toaster } from "sonner";



export const metadata: Metadata = {
    title: "Join JobSift | Sign in or create an account",
    description:
        "Sign in to your JobSift account or create one to find opportunities and move your career forward.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body
                className={`${fontVariables} font-sans antialiased`}
            >
                <Providers>
                    <Navbar />
                    {children}
                    <Toaster />
                </Providers>
            </body>
        </html>
    );
}
