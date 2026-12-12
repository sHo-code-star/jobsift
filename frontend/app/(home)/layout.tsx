import "@/app/globals.css";
import Footer from "@/components/common/footer";
import { Navbar } from "@/components/navigation/navbar";
import { Providers } from "@/utils/providers";
import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import { Toaster } from "sonner";



export const metadata: Metadata = {
    title: "JobSift | Find your next opportunity",
    description:
        "Discover career opportunities, explore roles by category, and take the next step in your job search with JobSift.",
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
                    <Footer />
                    <Toaster />
                </Providers>
            </body>
        </html>
    );
}
