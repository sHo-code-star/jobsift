import UnsubscribeView from "@/components/premium/unsubscribeView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Job alert e-mails | JobSift", robots: { index: false } };

export default function Page() {
    return <UnsubscribeView />;
}
