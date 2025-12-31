import { formatPrice } from "@/lib/utils/format";
import { BRAND_NAME } from "@/lib/utils/site";

type EmailItem = {
  title: string;
  qty: number;
  price: number;
  currency: string;
};

type RequestReceivedInput = {
  orderNumber: string;
  email: string;
  items: EmailItem[];
  trackUrl: string;
};

type PaymentLinkInput = {
  orderNumber: string;
  paymentUrl: string;
  trackUrl?: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderItems(items: EmailItem[]) {
  if (!items.length) {
    return "<p>No items listed.</p>";
  }
  const rows = items
    .map((item) => {
      const title = escapeHtml(item.title || "Item");
      const price = formatPrice(item.price, item.currency);
      return `<li style="margin:0 0 6px 0;">${item.qty} x ${title} <span style="color:#6b6258;">(${price})</span></li>`;
    })
    .join("");
  return `<ul style="margin:0;padding-left:18px;">${rows}</ul>`;
}

function renderLayout(title: string, body: string, cta?: { label: string; href: string }) {
  const supportEmail = process.env.SUPPORT_EMAIL ?? "support@moppetbrandname.shop";
  const ctaHtml = cta
    ? `<p style="margin:24px 0 0;"><a href="${cta.href}" style="background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:9999px;display:inline-block;">${cta.label}</a></p>`
    : "";

  return `
    <div style="background:#f7f3ee;padding:28px 16px;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:18px;padding:24px 24px 20px;font-family:Arial,Helvetica,sans-serif;color:#1f1b16;">
        <p style="letter-spacing:0.2em;text-transform:uppercase;font-size:10px;color:#9c9185;margin:0 0 8px;">${BRAND_NAME}</p>
        <h1 style="font-size:22px;margin:0 0 12px;font-weight:600;">${title}</h1>
        ${body}
        ${ctaHtml}
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
        <p style="font-size:12px;color:#6b6258;margin:0;">
          Need help? Reply to this email or contact <a href="mailto:${supportEmail}" style="color:#6b6258;">${supportEmail}</a>.
        </p>
      </div>
    </div>
  `;
}

export function buildRequestReceivedEmail(input: RequestReceivedInput) {
  const subject = `We received your request ${input.orderNumber}`;
  const body = `
    <p style="margin:0 0 12px;">Thank you. We have received your purchase request.</p>
    <p style="margin:0 0 6px;"><strong>Reference:</strong> ${escapeHtml(input.orderNumber)}</p>
    <p style="margin:0 0 12px;"><strong>Email:</strong> ${escapeHtml(input.email)}</p>
    <p style="margin:0 0 8px;"><strong>Items:</strong></p>
    ${renderItems(input.items)}
    <p style="margin:16px 0 0;">We will send a secure payment link shortly.</p>
  `;
  const html = renderLayout("Request received", body, {
    label: "Track your request",
    href: input.trackUrl,
  });
  const textLines = [
    "We received your purchase request.",
    `Reference: ${input.orderNumber}`,
    `Email: ${input.email}`,
    "Items:",
    ...input.items.map((item) => `- ${item.qty} x ${item.title} (${formatPrice(item.price, item.currency)})`),
    `Track: ${input.trackUrl}`,
  ];
  return { subject, html, text: textLines.join("\n") };
}

export function buildPaymentLinkEmail(input: PaymentLinkInput) {
  const subject = "Your secure payment link";
  const trackHtml = input.trackUrl
    ? `<p style="margin:12px 0 0;"><a href="${input.trackUrl}" style="color:#6b6258;">Track your request</a></p>`
    : "";
  const body = `
    <p style="margin:0 0 12px;">Your payment link is ready for request ${escapeHtml(input.orderNumber)}.</p>
    <p style="margin:0 0 12px;">Use the button below to complete payment.</p>
    <p style="margin:16px 0 0;color:#6b6258;font-size:13px;">
      If the button does not work, copy and paste this URL:<br/>
      <a href="${input.paymentUrl}" style="color:#6b6258;">${input.paymentUrl}</a>
    </p>
    ${trackHtml}
  `;
  const html = renderLayout("Payment link ready", body, {
    label: "Open payment link",
    href: input.paymentUrl,
  });
  const textLines = [
    `Your payment link is ready for request ${input.orderNumber}.`,
    `Payment link: ${input.paymentUrl}`,
  ];
  if (input.trackUrl) {
    textLines.push(`Track: ${input.trackUrl}`);
  }
  return { subject, html, text: textLines.join("\n") };
}
