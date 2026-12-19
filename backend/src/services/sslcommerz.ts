import axios from "axios";

// SSLCommerz hosted checkout (bKash, Nagad, Rocket and cards on one page).
// Sandbox by default; set SSLCZ_IS_LIVE=true only with a live merchant store.
// Docs: https://developer.sslcommerz.com/doc/v4/

const isLive = () => process.env.SSLCZ_IS_LIVE === "true";
const baseUrl = () => (isLive() ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com");

export const sslcommerzConfigured = () =>
    Boolean(process.env.SSLCZ_STORE_ID && process.env.SSLCZ_STORE_PASSWORD);

// The public address of this API, which SSLCommerz sends the customer back to.
export const apiPublicUrl = () => (process.env.BACKEND_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");

/**
 * How premium plans are paid for:
 * - "sslcommerz" when the store details are set (real or sandbox payments);
 * - "jobsift-pay" otherwise: JobSift's simulated QR gateway, where no money moves;
 * - "off" when PAYMENT_MODE=off, so nothing can be bought.
 */
export const paymentMode = (): "sslcommerz" | "jobsift-pay" | "off" => {
    if (sslcommerzConfigured() && apiPublicUrl()) return "sslcommerz";
    return process.env.PAYMENT_MODE === "off" ? "off" : "jobsift-pay";
};

export interface CheckoutRequest {
    tranId: string;
    amount: number;
    currency: string;
    productName: string;
    customer: { name: string; email: string; phone?: string };
}

/** Starts a checkout session and returns the SSLCommerz payment page address. */
export async function startCheckout(order: CheckoutRequest): Promise<string> {
    const callback = `${apiPublicUrl()}/payment/sslcommerz`;
    const form = new URLSearchParams({
        store_id: process.env.SSLCZ_STORE_ID ?? "",
        store_passwd: process.env.SSLCZ_STORE_PASSWORD ?? "",
        total_amount: order.amount.toFixed(2),
        currency: order.currency,
        tran_id: order.tranId,
        success_url: `${callback}/success`,
        fail_url: `${callback}/fail`,
        cancel_url: `${callback}/cancel`,
        ipn_url: `${callback}/ipn`,
        product_name: order.productName,
        product_category: "Online service",
        product_profile: "non-physical-goods",
        shipping_method: "NO",
        num_of_item: "1",
        cus_name: order.customer.name || "JobSift candidate",
        cus_email: order.customer.email,
        cus_phone: order.customer.phone || "01700000000",
        cus_add1: "Bangladesh",
        cus_city: "Sylhet",
        cus_country: "Bangladesh",
    });

    const { data } = await axios.post(`${baseUrl()}/gwprocess/v4/api.php`, form.toString(), {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 20000,
    });
    if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
        throw new Error(data?.failedreason || "SSLCommerz did not start the payment");
    }
    return String(data.GatewayPageURL);
}

export interface ValidatedPayment {
    valid: boolean;
    tranId?: string;
    amount?: number;
    currency?: string;
    valId?: string;
    bankTranId?: string;
    cardType?: string;
}

/**
 * Asks SSLCommerz whether a payment really succeeded. The success page can be
 * faked by anyone, so credits are only added after this check passes.
 */
export async function validatePayment(valId: string): Promise<ValidatedPayment> {
    if (!valId) return { valid: false };
    const { data } = await axios.get(`${baseUrl()}/validator/api/validationserverAPI.php`, {
        params: {
            val_id: valId,
            store_id: process.env.SSLCZ_STORE_ID,
            store_passwd: process.env.SSLCZ_STORE_PASSWORD,
            format: "json",
        },
        timeout: 20000,
    });
    const status = String(data?.status ?? "");
    return {
        valid: status === "VALID" || status === "VALIDATED",
        tranId: data?.tran_id,
        amount: Number(data?.amount),
        currency: data?.currency,
        valId: data?.val_id,
        bankTranId: data?.bank_tran_id,
        cardType: data?.card_type,
    };
}
