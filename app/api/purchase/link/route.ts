import { prisma } from "@/lib/prisma";
import { safeJson } from "@/lib/utils/stripe";
import { sendEmail } from "@/lib/email";
import { buildPaymentLinkEmail } from "@/lib/email/templates";
import { getSiteUrl } from "@/lib/utils/site";
import { createApiContext, jsonError, jsonOk, logApiError, logApiSuccess, logApiWarning, maskEmail } from "@/lib/utils/api";
import { getAdminSession } from "@/lib/auth/admin";

type Body = {
  orderNumber?: string;
  paymentLinkUrl?: string;
  paypalInvoiceUrl?: string;
  note?: string;
};

export async function POST(request: Request) {
  const ctx = createApiContext(request);
  const session = await getAdminSession();
  const token = process.env.ADMIN_PAYMENT_LINK_TOKEN;
  if (process.env.NODE_ENV === "production" && !token) {
    logApiError(ctx, 500, new Error("ADMIN_PAYMENT_LINK_TOKEN not configured"));
    return jsonError("ADMIN_PAYMENT_LINK_TOKEN not configured", 500, ctx);
  }

  if (!session) {
    if (token) {
      const header = request.headers.get("x-admin-token");
      if (header !== token) {
        logApiWarning(ctx, 401, { authorized: false });
        return jsonError("Unauthorized", 401, ctx);
      }
    } else {
      logApiWarning(ctx, 401, { authorized: false });
      return jsonError("Unauthorized", 401, ctx);
    }
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    logApiWarning(ctx, 400, { reason: "invalid_json" });
    return jsonError("Invalid request body", 400, ctx);
  }
  if (!body.orderNumber) {
    logApiWarning(ctx, 400, { missing: "orderNumber" });
    return jsonError("orderNumber is required", 400, ctx);
  }
  if (!body.paymentLinkUrl && !body.paypalInvoiceUrl) {
    logApiWarning(ctx, 400, { orderNumber: body.orderNumber, missing: "payment_link_url" });
    return jsonError("payment_link_url or paypal_invoice_url is required", 400, ctx);
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber: body.orderNumber },
      include: { shipments: true },
    });
    if (!order) {
      logApiWarning(ctx, 404, { orderNumber: body.orderNumber });
      return jsonError("Order not found", 404, ctx);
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
    const siteUrl = getSiteUrl(request.headers.get("origin") ?? undefined);
    const trackUrl = `${siteUrl}/track-order?orderNumber=${order.orderNumber}&email=${encodeURIComponent(order.email)}`;
    const emailTemplate = buildPaymentLinkEmail({
      orderNumber: order.orderNumber,
      paymentUrl: link,
      trackUrl,
    });
    await sendEmail({
      to: order.email,
      subject: emailTemplate.subject,
      text: emailTemplate.text,
      html: emailTemplate.html,
    });

    logApiSuccess(ctx, 200, { orderNumber: body.orderNumber, email: maskEmail(order.email) });
    return jsonOk({ ok: true }, ctx);
  } catch (error) {
    logApiError(ctx, 500, error, { orderNumber: body.orderNumber });
    return jsonError("Unable to send payment link", 500, ctx);
  }
}
