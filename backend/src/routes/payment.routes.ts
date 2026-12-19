import express, { Router } from "express";
import {
    approvePay,
    cancelOrder,
    cancelPay,
    getMyPremium,
    getOrder,
    getPayRequest,
    getPlans,
    listMyPayments,
    lookupPayCode,
    sendPayCode,
    sslcommerzIpn,
    sslcommerzNotPaid,
    sslcommerzSuccess,
    startCheckout,
} from "../controllers/payment.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";

const signedIn = [setAuthorization, authecticationMiddleware];

// Plans and the signed-in candidate's access.
export const premiumRouter = Router();
premiumRouter.get("/plans", getPlans);
premiumRouter.get("/me", ...signedIn, getMyPremium);

// Checkout on the laptop (signed in).
export const paymentRouter = Router();
paymentRouter.use(...signedIn);
paymentRouter.post("/checkout", startCheckout);
paymentRouter.get("/order/:tranId", getOrder);
paymentRouter.post("/order/:tranId/cancel", cancelOrder);
paymentRouter.get("/my", listMyPayments);

// JobSift Pay on the phone: no login, the secret link from the QR code is the
// key, and approval needs the one-time code e-mailed to the account holder.
export const jobsiftPayRouter = Router();
jobsiftPayRouter.post("/lookup", lookupPayCode);
jobsiftPayRouter.get("/:token", getPayRequest);
jobsiftPayRouter.post("/:token/send-code", sendPayCode);
jobsiftPayRouter.post("/:token/approve", approvePay);
jobsiftPayRouter.post("/:token/cancel", cancelPay);

// SSLCommerz sends the customer (and its IPN) back here with a form POST from
// its own domain, so these routes are mounted before the CORS check. They trust
// nothing in the form: every payment is confirmed with SSLCommerz's validation API.
export const sslcommerzCallbackRouter = Router();
sslcommerzCallbackRouter.use(express.urlencoded({ extended: false }));
sslcommerzCallbackRouter.post("/success", sslcommerzSuccess);
sslcommerzCallbackRouter.post("/fail", sslcommerzNotPaid("failed"));
sslcommerzCallbackRouter.post("/cancel", sslcommerzNotPaid("cancelled"));
sslcommerzCallbackRouter.post("/ipn", sslcommerzIpn);
