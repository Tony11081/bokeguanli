import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeJson } from "@/lib/utils/stripe";
import { sendEmail } from "@/lib/email";

type Body = {
  orderNumber?: string;
  paymentLinkUrl?: string;
  paypalInvoiceUrl?: string;
  note?: string;
};

export async function POST(request: Request) {
  const token = process.env.ADMIN_PAYMENT_LINK_TOKEN;
  if (process.env.NODE_ENV === "production" && !token) {
    return NextResponse.json({ error: "ADMIN_PAYMENT_LINK_TOKEN not configured" }, { status: 500 });
  }

  if (token) {
    const header = request.headers.get("x-admin-token");
    if (header !== token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const body = (await request.json()) as Body;
  if (!body.orderNumber) {
    return NextResponse.json({ error: "orderNumber is required" }, { status: 400 });
  }
  if (!body.paymentLinkUrl && !body.paypalInvoiceUrl) {
    return NextResponse.json({ error: "payment_link_url or paypal_invoice_url is required" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { orderNumber: body.orderNumber }, include: { shipments: true } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const shipment = order.shipments[0];
  const history = Array.isArray(shipment?.statusHistory) ? shipment?.statusHistory : [];
  const updatedHistory = [
    ...history,
    {
      timestamp: new Date().toISOString(),
      status: "Payment link sent",
      message: body.paymentLinkUrl ? "Stripe/hosted link sent" : "PayPal invoice sent",
    },
  ];

  await prisma.order.update({
    where: { orderNumber: body.orderNumber },
    data: {
      paymentLinkUrl: body.paymentLinkUrl ?? order.paymentLinkUrl,
      paypalInvoiceUrl: body.paypalInvoiceUrl ?? order.paypalInvoiceUrl,
      shipments: shipment
        ? {
            update: {
              where: { id: shipment.id },
              data: { statusHistory: safeJson(updatedHistory) },
            },
          }
        : {
            create: {
              statusHistory: safeJson(updatedHistory),
            },
          },
    },
  });

  const link = body.paymentLinkUrl ?? body.paypalInvoiceUrl ?? "";
  await sendEmail({
    to: order.email,
    subject: "Your secure payment link",
    text: `Your payment link is ready: ${link}`,
    html: `
      <p>Your payment link is ready.</p>
      <p><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:9999px;background:#111;color:#fff;text-decoration:none;">Open payment link</a></p>
      <p>If the button does not work, copy and paste this URL:</p>
      <p><a href="${link}">${link}</a></p>
    `,
  });

  return NextResponse.json({ ok: true });
}
