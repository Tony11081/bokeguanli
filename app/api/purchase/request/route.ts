import { OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { createOrder } from "@/lib/data/orders";
import { prisma } from "@/lib/prisma";
import { isInvoiceMode } from "@/lib/utils/env";
import { generateRequestNumber, safeJson } from "@/lib/utils/stripe";
import { sendEmail } from "@/lib/email";

type RequestBody = {
  items: Array<{ productId: string; quantity: number }>;
  email: string;
  cardholderName: string;
  billingCountry: string;
  billingAddress?: {
    line1?: string;
    line2?: string;
    city?: string;
    postalCode?: string;
    region?: string;
  };
};

export async function POST(request: Request) {
  if (!isInvoiceMode) {
    return NextResponse.json({ error: "Invoice mode disabled" }, { status: 400 });
  }

  const body = (await request.json()) as RequestBody;
  if (!body?.items?.length) {
    return NextResponse.json({ error: "Bag is empty" }, { status: 400 });
  }
  if (!body.email || !body.cardholderName || !body.billingCountry) {
    return NextResponse.json({ error: "Email, cardholder name, and billing country are required" }, { status: 400 });
  }

  try {
    const uniqueProductIds = Array.from(new Set(body.items.map((item) => item.productId)));
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds } },
      include: { images: true },
    });

    if (dbProducts.length !== uniqueProductIds.length) {
      return NextResponse.json({ error: "One or more products are unavailable" }, { status: 400 });
    }

    const subtotal = body.items.reduce((sum, item) => {
      const product = dbProducts.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + Number(product.price) * (item.quantity || 1);
    }, 0);

    const orderNumber = generateRequestNumber();
    const addressJson = safeJson({
      fullName: body.cardholderName,
      country: body.billingCountry,
      ...body.billingAddress,
    });

    const order = await createOrder({
      email: body.email.toLowerCase(),
      mode: "request",
      orderNumber,
      status: OrderStatus.AWAITING_PAYMENT_LINK,
      subtotal,
      shippingTotal: 0,
      taxTotal: 0,
      total: subtotal,
      currency: "USD",
      paymentMethod: "invoice",
      shippingAddress: addressJson,
      billingAddress: addressJson,
      items: body.items.map((item) => {
        const product = dbProducts.find((p) => p.id === item.productId)!;
        return {
          productId: product.id,
          qty: item.quantity || 1,
          price: Number(product.price),
          currency: product.currency,
          titleSnapshot: product.titleEn,
        };
      }),
      tracking: {
        statusHistory: [
          {
            timestamp: new Date().toISOString(),
            status: "Request received",
            message: "We have received your purchase request.",
          },
        ],
      },
    });

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin") ?? "http://localhost:3000";
    const trackUrl = `${siteUrl}/track-order?orderNumber=${order.orderNumber}&email=${encodeURIComponent(order.email)}`;

    await sendEmail({
      to: body.email,
      subject: "We received your request",
      text: `Your request ${order.orderNumber} has been received. We will send a secure payment link shortly.\nTrack: ${trackUrl}`,
      html: `
        <p>Thank you. We’ve received your request.</p>
        <p><strong>Reference:</strong> ${order.orderNumber}</p>
        <p><strong>Email:</strong> ${order.email}</p>
        <p><strong>Items:</strong></p>
        <ul>
          ${order.items
            .map((item) => `<li>${item.qty} × ${item.titleSnapshot ?? ""} — ${item.currency} ${item.price}</li>`)
            .join("")}
        </ul>
        <p><a href="${trackUrl}">Track your request</a></p>
      `,
    });

    return NextResponse.json({ orderNumber: order.orderNumber });
  } catch (error) {
    console.error("Invoice request error", error);
    return NextResponse.json({ error: "Unable to submit request" }, { status: 500 });
  }
}
