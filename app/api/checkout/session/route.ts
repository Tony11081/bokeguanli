import type { Prisma, Product } from "@prisma/client";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createOrder } from "@/lib/data/orders";
import { filterMockProducts } from "@/lib/data/products";
import { mockOrder } from "@/lib/data/mock-orders";
import { prisma } from "@/lib/prisma";
import { isProd } from "@/lib/utils/env";
import { STRIPE_API_VERSION, generateOrderNumber } from "@/lib/utils/stripe";

type CheckoutItem = {
  productId: string;
  quantity: number;
};

type CheckoutPayload = {
  items: Array<{ productId?: string; quantity?: number }>;
  address?: { email?: string; [key: string]: unknown };
  shipping?: { price?: number; [key: string]: unknown };
};

const ALLOWED_COUNTRIES: Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] = [
  "US",
  "CA",
  "GB",
  "FR",
  "DE",
  "ES",
  "IT",
];

export async function POST(request: Request) {
  const body = (await request.json()) as CheckoutPayload;
  const { items, address, shipping } = body ?? {};

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Bag is empty" }, { status: 400 });
  }

  const normalizedItems: CheckoutItem[] = items
    .map((item) => ({
      productId: item?.productId ?? "",
      quantity: Number(item?.quantity) || 1,
    }))
    .filter((item: CheckoutItem) => !!item.productId);

  if (normalizedItems.length === 0) {
    return NextResponse.json({ error: "Products are missing from the request" }, { status: 400 });
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    request.headers.get("origin") ??
    (isProd ? null : "http://localhost:3000");
  if (!siteUrl) {
    return NextResponse.json({ error: "Site URL is not configured" }, { status: 500 });
  }
  const orderNumber = generateOrderNumber();
  const stripeSecret = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecret) {
    if (isProd) {
      return NextResponse.json({ error: "Stripe secret missing" }, { status: 500 });
    }
    const order = await mockCreateOrder(normalizedItems, { address, shipping, orderNumber });
    return NextResponse.json({ orderNumber: order.orderNumber });
  }

  try {
    const stripe = new Stripe(stripeSecret, { apiVersion: STRIPE_API_VERSION });
    const uniqueProductIds = Array.from(new Set(normalizedItems.map((item) => item.productId)));

    const dbProducts: (Product & { images: { url: string }[] })[] = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds } },
      include: { images: true },
    });

    if (dbProducts.length !== uniqueProductIds.length) {
      return NextResponse.json({ error: "One or more products are unavailable" }, { status: 400 });
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = normalizedItems.map((item) => {
      const product = dbProducts.find((p) => p.id === item.productId);
      if (!product) {
        throw new Error(`Product ${item.productId} not found`);
      }

      const unitAmount = Math.round(Number(product.price) * 100);
      if (!Number.isFinite(unitAmount) || unitAmount <= 0) {
        throw new Error(`Invalid price for product ${product.id}`);
      }

      return {
        quantity: item.quantity,
        price_data: {
          currency: (product.currency || "USD").toLowerCase(),
          unit_amount: unitAmount,
          product_data: {
            name: product.titleEn,
            images: product.images?.length ? [product.images[0].url] : undefined,
            metadata: {
              productId: product.id,
              slug: product.slug,
            },
          },
        },
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: address?.email,
      success_url: `${siteUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/bag`,
      shipping_address_collection: { allowed_countries: ALLOWED_COUNTRIES },
      shipping_options: [
        {
          shipping_rate_data: {
            display_name: "Standard",
            type: "fixed_amount",
            fixed_amount: { amount: 1500, currency: "usd" },
            delivery_estimate: {
              minimum: { unit: "business_day", value: 3 },
              maximum: { unit: "business_day", value: 5 },
            },
          },
        },
        {
          shipping_rate_data: {
            display_name: "Express",
            type: "fixed_amount",
            fixed_amount: { amount: 3500, currency: "usd" },
            delivery_estimate: {
              minimum: { unit: "business_day", value: 1 },
              maximum: { unit: "business_day", value: 2 },
            },
          },
        },
      ],
      line_items: lineItems,
      metadata: {
        orderNumber,
      },
    });

    if (!session.url) {
      throw new Error("Stripe session missing URL");
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error", error);
    const message = error instanceof Error ? error.message : "Unable to start checkout";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function mockCreateOrder(
  items: CheckoutItem[],
  {
    address,
    shipping,
    orderNumber,
  }: { address?: CheckoutPayload["address"]; shipping?: CheckoutPayload["shipping"]; orderNumber: string },
) {
  const lookup = new Map(filterMockProducts({ limit: 100 }).map((p) => [p.id, p]));

  const subtotal = items.reduce((sum, item) => {
    const product = lookup.get(item.productId);
    return sum + (product ? Number(product.price) * item.quantity : 0);
  }, 0);
  const shippingTotal = shipping?.price ?? 0;
  const taxTotal = Math.round(subtotal * 0.08);
  const total = subtotal + shippingTotal + taxTotal;

  try {
    const order = await createOrder({
      email: address?.email ?? "guest@example.com",
      subtotal,
      shippingTotal,
      taxTotal,
      total,
      orderNumber,
      shippingAddress: (address ?? {}) as Prisma.InputJsonValue,
      billingAddress: (address ?? {}) as Prisma.InputJsonValue,
      currency: "USD",
      items: items.map((item) => {
        const product = lookup.get(item.productId);
        return {
          productId: item.productId ?? (lookup.keys().next().value as string),
          qty: item.quantity,
          price: product ? Number(product.price) : 0,
          currency: product?.currency ?? "USD",
          titleSnapshot: product?.titleEn,
        };
      }),
      tracking: {
        carrier: "DHL",
        trackingNumber: "MOCK-TRACK",
        statusHistory: [
          {
            timestamp: new Date().toISOString(),
            status: "LABEL_CREATED",
            message: "Order placed",
          },
        ],
      },
    });
    return order;
  } catch (err) {
    console.warn("Mock order creation failed, falling back to in-memory mock.", err);
    return { ...mockOrder, orderNumber };
  }
}
