import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createOrder } from "@/lib/data/orders";
import { prisma } from "@/lib/prisma";
import { isProd } from "@/lib/utils/env";
import { STRIPE_API_VERSION, safeJson } from "@/lib/utils/stripe";

export async function POST(request: Request) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeSecret || !webhookSecret) {
    const message = "Stripe webhook secret missing";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const rawBody = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });
  }

  try {
    const stripe = new Stripe(stripeSecret, { apiVersion: STRIPE_API_VERSION });
    const event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { expand: ["data.price.product"] });
      const shippingDetails = (session as Stripe.Checkout.Session & {
        shipping_details?: Stripe.Checkout.Session.CollectedInformation.ShippingDetails | null;
      }).shipping_details;
      const customerDetails =
        (session as Stripe.Checkout.Session & {
          customer_details?: Stripe.Checkout.Session.CustomerDetails | null;
        }).customer_details ?? session.customer_details;

      const subtotal = (session.amount_subtotal ?? 0) / 100;
      const total = (session.amount_total ?? 0) / 100;
      const shippingTotal = (session.total_details?.amount_shipping ?? 0) / 100;
      const taxTotal = total - subtotal - shippingTotal;

      const orderNumber =
        session.metadata?.orderNumber ??
        `UOOTD-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${Math.floor(
          Math.random() * 90000 + 10000,
        )}`;

      // Prevent duplicate creation
      const existing = await prisma.order.findFirst({ where: { stripeSessionId: session.id } });
      if (existing) {
        return NextResponse.json({ received: true });
      }

      const orderItems = lineItems.data.map((item) => ({
        productId: (item.price?.product as Stripe.Product)?.metadata?.productId ?? "",
        qty: item.quantity ?? 1,
        price: (item.price?.unit_amount ?? 0) / 100,
        currency: session.currency?.toUpperCase() ?? "USD",
        titleSnapshot: item.description ?? item.price?.nickname ?? "",
      }));

      if (orderItems.some((item) => !item.productId)) {
        throw new Error("Line item missing product metadata");
      }

      await createOrder({
        email: (session.customer_details?.email ?? session.customer_email ?? "").toLowerCase(),
        stripeSessionId: session.id,
        orderNumber,
        subtotal,
        shippingTotal,
        taxTotal: taxTotal > 0 ? taxTotal : 0,
        total,
        currency: session.currency?.toUpperCase() ?? "USD",
        shippingAddress: safeJson(shippingDetails),
        billingAddress: safeJson(customerDetails),
        paymentMethod: "stripe",
        items: orderItems,
        tracking: {
          carrier: "DHL",
          trackingNumber: "STRIPE-" + session.id.slice(-6),
          statusHistory: [
            {
              timestamp: new Date().toISOString(),
              status: "LABEL_CREATED",
              message: "Order placed",
            },
          ],
        },
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook error", err);
    if (!isProd) {
      return NextResponse.json({ error: "Webhook failed", details: String(err) }, { status: 400 });
    }
    return NextResponse.json({ error: "Webhook failed" }, { status: 400 });
  }
}
