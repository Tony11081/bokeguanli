import { NextResponse } from "next/server";
import { getOrderByNumberAndEmail } from "@/lib/data/orders";
import { mockOrder } from "@/lib/data/mock-orders";
import { isProd } from "@/lib/utils/env";

export const revalidate = 0;

async function lookup(orderNumber?: string | null, email?: string | null) {
  if (!orderNumber || !email) {
    return NextResponse.json({ error: "Order number and email are required" }, { status: 400 });
  }

  const order = await getOrderByNumberAndEmail(orderNumber, email);
  if (!order) {
    if (!isProd && orderNumber === mockOrder.orderNumber && email.trim().toLowerCase() === mockOrder.email.toLowerCase()) {
      return NextResponse.json({ found: true, order: mockOrder });
    }
    return NextResponse.json({ found: false }, { status: 404 });
  }

  return NextResponse.json({ found: true, order });
}

export async function POST(request: Request) {
  const body = await request.json();
  return lookup(body?.orderNumber, body?.email);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return lookup(searchParams.get("orderNumber"), searchParams.get("email"));
}
