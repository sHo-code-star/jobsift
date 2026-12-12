import { Geist, Geist_Mono, Poppins } from "next/font/google";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Headings use Poppins, the same face as the logo.
export const poppins = Poppins({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${poppins.variable}`;
