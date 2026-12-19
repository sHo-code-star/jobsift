"use client";

import { Button } from "@/components/ui/button";
import { longDate, Receipt, taka } from "@/lib/premium";
import { CheckCircle2, Printer } from "lucide-react";

const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

const rows = (receipt: Receipt): [string, string][] => [
    ["Plan", `${receipt.plan} (30 days)`],
    ["Amount", taka(receipt.amount)],
    ["Paid with", receipt.method],
    ["Paid on", receipt.paidAt ? new Date(receipt.paidAt).toLocaleString("en-GB") : ""],
    ["Active until", longDate(receipt.validUntil)],
    ["Account", receipt.email],
    ["Transaction ID", receipt.tranId],
];

/** Opens a clean, printable receipt; the browser's print dialog can save it as PDF. */
function printReceipt(receipt: Receipt) {
    const win = window.open("", "_blank", "width=520,height=720");
    if (!win) return;
    const body = rows(receipt)
        .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`)
        .join("");
    win.document.write(`<!DOCTYPE html><html><head><title>JobSift receipt ${escapeHtml(receipt.tranId)}</title>
<style>body{font-family:Arial,sans-serif;color:#0f172a;padding:32px;max-width:460px;margin:auto}
h1{font-size:20px;margin:0}p{color:#475569;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:20px;font-size:14px}
td{padding:9px 0;border-bottom:1px solid #e2e8f0}td:last-child{text-align:right;font-weight:600}
.brand{color:#6d28d9;font-weight:700;font-size:22px;margin-bottom:12px}.note{margin-top:24px;font-size:12px}</style></head>
<body><div class="brand">JobSift</div><h1>Payment receipt</h1><p>Thank you. Your payment was received.</p>
<table>${body}</table><p class="note">JobSift Pay runs in test mode for this project, so no real money was charged.</p>
<script>window.onload=function(){window.print()}</script></body></html>`);
    win.document.close();
}

const ReceiptCard = ({ receipt, children }: { receipt: Receipt; children?: React.ReactNode }) => (
    <div className="space-y-5">
        <div className="text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
            </span>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Payment successful</h2>
            <p className="mt-1 text-sm text-slate-600">{receipt.plan} is active until {longDate(receipt.validUntil)}.</p>
        </div>
        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 text-sm">
            {rows(receipt).map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="break-all text-right font-medium text-slate-900">{value}</dd>
                </div>
            ))}
        </dl>
        <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="sm:flex-1" onClick={() => printReceipt(receipt)}>
                <Printer className="mr-2 h-4 w-4" /> Print or save receipt
            </Button>
            {children}
        </div>
    </div>
);

export default ReceiptCard;
