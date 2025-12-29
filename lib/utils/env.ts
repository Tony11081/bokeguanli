export const isProd = process.env.NODE_ENV === "production";

export type PaymentMode = "invoice" | "stripe";

const rawPaymentMode = process.env.PAYMENT_MODE ?? process.env.NEXT_PUBLIC_PAYMENT_MODE ?? "invoice";
export const paymentMode: PaymentMode = rawPaymentMode === "stripe" ? "stripe" : "invoice";
export const isInvoiceMode = paymentMode !== "stripe";
