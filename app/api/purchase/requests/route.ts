import { OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const token = process.env.ADMIN_PAYMENT_LINK_TOKEN;
  if (token) {
    const header = request.headers.get("x-admin-token");
    if (header !== token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const requests = await prisma.order.findMany({
    where: { status: OrderStatus.AWAITING_PAYMENT_LINK },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
    },
    take: 100,
  });

  return NextResponse.json({ requests });
}
