import { OrderStatus } from "@prisma/client";
import { createOrder } from "@/lib/data/orders";
import { prisma } from "@/lib/prisma";
import { isInvoiceMode } from "@/lib/utils/env";
import { generateRequestNumber, safeJson } from "@/lib/utils/stripe";
import { sendEmail } from "@/lib/email";
import {
  createApiContext,
  jsonError,
  jsonOk,
  logApiError,
  logApiSuccess,
  logApiWarning,
  maskEmail,
} from "@/lib/utils/api";
import { applyDiscount, getActiveDiscounts, resolveDiscountPercent } from "@/lib/utils/discounts";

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
  const ctx = createApiContext(request);
  if (!isInvoiceMode) {
    logApiWarning(ctx, 400, { reason: "invoice_mode_disabled" });
    return jsonError("Invoice mode disabled", 400, ctx);
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    logApiWarning(ctx, 400, { reason: "invalid_json" });
    return jsonError("Invalid request body", 400, ctx);
  }

  if (!body?.items?.length) {
    logApiWarning(ctx, 400, { reason: "empty_bag" });
    return jsonError("Bag is empty", 400, ctx);
  }
  if (!body.email || !body.cardholderName || !body.billingCountry) {
    logApiWarning(ctx, 400, { reason: "missing_fields", email: maskEmail(body.email) });
    return jsonError("Email, cardholder name, and billing country are required", 400, ctx);
  }

  try {
    const uniqueProductIds = Array.from(new Set(body.items.map((item) => item.productId)));
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds } },
      include: { images: true },
    });
    const discounts = await getActiveDiscounts();

    if (dbProducts.length !== uniqueProductIds.length) {
      logApiWarning(ctx, 400, { reason: "product_unavailable", count: dbProducts.length });
      return jsonError("One or more products are unavailable", 400, ctx);
    }

    const subtotal = body.items.reduce((sum, item) => {
      const product = dbProducts.find((p) => p.id === item.productId);
      if (!product) return sum;
      const discountPercent = resolveDiscountPercent(product.id, product.categoryId, discounts);
      const unitPrice = applyDiscount(Number(product.price), discountPercent);
      return sum + unitPrice * (item.quantity || 1);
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
        const discountPercent = resolveDiscountPercent(product.id, product.categoryId, discounts);
        const unitPrice = applyDiscount(Number(product.price), discountPercent);
        return {
          productId: product.id,
          qty: item.quantity || 1,
          price: unitPrice,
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

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin") ?? "http://localhost:3000";
    const trackUrl = `${siteUrl}/track-order?orderNumber=${order.orderNumber}&email=${encodeURIComponent(order.email)}`;

    await sendEmail({
      to: body.email,
      subject: "We received your request",
      text: `Your request ${order.orderNumber} has been received. We will send a secure payment link shortly.\nTrack: ${trackUrl}`,
      html: `
        <p>Thank you. We have received your request.</p>
        <p><strong>Reference:</strong> ${order.orderNumber}</p>
        <p><strong>Email:</strong> ${order.email}</p>
        <p><strong>Items:</strong></p>
        <ul>
          ${order.items
            .map((item) => `<li>${item.qty} x ${item.titleSnapshot ?? ""} - ${item.currency} ${item.price}</li>`)
            .join("")}
        </ul>
        <p><a href="${trackUrl}">Track your request</a></p>
      `,
    });

    logApiSuccess(ctx, 200, {
      orderNumber: order.orderNumber,
      email: maskEmail(order.email),
      items: body.items.length,
    });
    return jsonOk({ orderNumber: order.orderNumber }, ctx);
  } catch (error) {
    logApiError(ctx, 500, error, { email: maskEmail(body.email), items: body.items?.length ?? 0 });
    return jsonError("Unable to submit request", 500, ctx);
  }
}
