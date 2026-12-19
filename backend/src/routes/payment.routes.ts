import express, { Router } from "express";
import {
    buyInterviewPack,
    cancelTestPayment,
    getTestPayment,
    listMyPayments,
    payTestPayment,
    sslcommerzIpn,
    sslcommerzNotPaid,
    sslcommerzSuccess,
} from "../controllers/payment.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import setAuthorization from "../middlewares/setAuthorization.middleware";

// Signed-in routes: start a purchase and see past purchases.
export const paymentRouter = Router();
paymentRouter.use(setAuthorization, authecticationMiddleware);
paymentRouter.post("/interview-pack", buyInterviewPack);
paymentRouter.get("/my", listMyPayments);
// Test mode checkout (used while no payment gateway is set up).
paymentRouter.get("/test/:tranId", getTestPayment);
paymentRouter.post("/test/:tranId/pay", payTestPayment);
paymentRouter.post("/test/:tranId/cancel", cancelTestPayment);

// SSLCommerz sends the customer (and its IPN) back here with a form POST from
// its own domain, so these routes are mounted before the CORS check. They trust
// nothing in the form: every payment is confirmed with SSLCommerz's validation API.
export const sslcommerzCallbackRouter = Router();
sslcommerzCallbackRouter.use(express.urlencoded({ extended: false }));
sslcommerzCallbackRouter.post("/success", sslcommerzSuccess);
sslcommerzCallbackRouter.post("/fail", sslcommerzNotPaid("failed"));
sslcommerzCallbackRouter.post("/cancel", sslcommerzNotPaid("cancelled"));
sslcommerzCallbackRouter.post("/ipn", sslcommerzIpn);
