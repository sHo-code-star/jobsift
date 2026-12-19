import PayApproval from "@/components/premium/payApproval";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Approve payment | JobSift Pay", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <PayApproval token={token} />;
}
