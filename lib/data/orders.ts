import { OrderStatus, Prisma, TrackingStatus } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { mockOrder } from "@/lib/data/mock-orders";
import { isProd } from "@/lib/utils/env";
import { generateOrderNumber, generateRequestNumber } from "@/lib/utils/stripe";

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: {
    items: {
      include: { product: { include: { images: true } } };
    };
    shipments: true;
  };
}>;

export async function getOrderByNumberAndEmail(
  orderNumber: string,
  email: string,
): Promise<OrderWithRelations | null> {
  noStore();

  try {
    return await prisma.order.findFirst({
      where: {
        orderNumber,
        email: email.trim().toLowerCase(),
      },
      include: {
        items: {
          include: {
            product: {
              include: { images: { orderBy: { sortOrder: "asc" } } },
            },
          },
        },
        shipments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
  } catch (error) {
    if (!isProd && orderNumber === mockOrder.orderNumber && email.trim().toLowerCase() === mockOrder.email.toLowerCase()) {
      return mockOrder as unknown as OrderWithRelations;
    }
    if (isProd) {
      throw error;
    }
    return null;
  }
}

type OrderItemInput = {
  productId: string;
  qty: number;
  price: number;
  currency: string;
  titleSnapshot?: string;
};

export async function createOrder(payload: {
  email: string;
  userId?: string;
  orderNumber?: string;
  mode?: "order" | "request";
  stripeSessionId?: string;
  status?: OrderStatus;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  currency?: string;
  shippingAddress: Prisma.InputJsonValue;
  billingAddress?: Prisma.InputJsonValue;
  paymentMethod?: string;
  paymentLinkUrl?: string | null;
  paypalInvoiceUrl?: string | null;
  items: OrderItemInput[];
  tracking?: {
    carrier?: string;
    trackingNumber?: string;
    status?: TrackingStatus;
    statusHistory?: Array<{ timestamp: string; status: TrackingStatus | string; message: string }>;
    eta?: Date;
  };
}): Promise<OrderWithRelations> {
  noStore();
  const toDecimal = (value: number) => new Prisma.Decimal(value);
  const orderNumber =
    payload.orderNumber ??
    (payload.mode === "request" ? generateRequestNumber() : generateOrderNumber());

  const order = (await prisma.order.create({
    data: {
      orderNumber,
      email: payload.email.trim().toLowerCase(),
      status: payload.status ?? OrderStatus.CONFIRMED,
      subtotal: toDecimal(payload.subtotal),
      shippingTotal: toDecimal(payload.shippingTotal),
      taxTotal: toDecimal(payload.taxTotal),
      total: toDecimal(payload.total),
      currency: payload.currency ?? "USD",
      stripeSessionId: payload.stripeSessionId,
      shippingAddress: payload.shippingAddress,
      billingAddress: payload.billingAddress,
      paymentMethod: payload.paymentMethod,
      paymentLinkUrl: payload.paymentLinkUrl ?? null,
      paypalInvoiceUrl: payload.paypalInvoiceUrl ?? null,
      userId: payload.userId,
      items: {
        create: payload.items.map((item) => ({
          productId: item.productId,
          qty: item.qty,
          price: toDecimal(item.price),
          currency: item.currency,
          titleSnapshot: item.titleSnapshot,
        })),
      },
      shipments: payload.tracking
        ? {
            create: {
              carrier: payload.tracking.carrier,
              trackingNumber: payload.tracking.trackingNumber,
              status: payload.tracking.status ?? TrackingStatus.LABEL_CREATED,
              statusHistory: payload.tracking.statusHistory ?? [],
              estimatedDelivery: payload.tracking.eta,
            },
          }
        : undefined,
    },
    include: {
      items: {
        include: {
          product: { include: { images: { orderBy: { sortOrder: "asc" } } } },
        },
      },
      shipments: true,
    },
  })) as OrderWithRelations;

  return order;
}
