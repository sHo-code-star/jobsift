import PayCodeEntry from "@/components/premium/payCodeEntry";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pay with a code | JobSift Pay", robots: { index: false } };

export default function Page() {
    return <PayCodeEntry />;
}
