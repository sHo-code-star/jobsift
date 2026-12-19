import CheckoutView from "@/components/premium/checkoutView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Checkout | JobSift Pay" };

export default function Page() {
    return <CheckoutView />;
}
