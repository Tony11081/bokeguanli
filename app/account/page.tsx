import Link from "next/link";
import { format } from "date-fns";
import type { Prisma } from "@prisma/client";
import { AccountSignIn } from "@/components/account/account-signin";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth/session";
import { formatPrice } from "@/lib/utils/format";

export const metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

type AccountPageProps = {
  searchParams?: {
    callbackUrl?: string;
  };
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const session = await getAuthSession();

  if (!session?.user?.email) {
    const callbackUrl = searchParams?.callbackUrl ?? "/account";
    const emailEnabled = Boolean(process.env.EMAIL_SERVER);
    const googleEnabled = Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
    );
    const passwordEnabled = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_EMAILS);

    return (
      <main className="min-h-screen bg-background px-4 pb-20 pt-10 sm:px-6 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Account</p>
          <h1 className="font-display text-3xl">Sign in to your account</h1>
          <p className="text-sm text-muted">
            Access your orders, saved lists, and personal details.
          </p>
          <div className="pt-4 text-left">
            <AccountSignIn
              callbackUrl={callbackUrl}
              emailEnabled={emailEnabled}
              googleEnabled={googleEnabled}
              passwordEnabled={passwordEnabled}
            />
          </div>
        </div>
      </main>
    );
  }

  type OrderSummary = Prisma.OrderGetPayload<{ include: { items: true } }>;
  let orders: OrderSummary[] = [];
  try {
    orders = await prisma.order.findMany({
      where: { email: session.user.email.toLowerCase() },
      orderBy: { createdAt: "desc" },
      include: { items: true },
      take: 20,
    });
  } catch (error) {
    console.error("Account orders lookup failed", error);
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-8 sm:px-6 md:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Account</p>
          <h1 className="font-display text-3xl leading-tight">Welcome, {session.user.name ?? "Guest"}</h1>
          <p className="text-sm text-muted">{session.user.email}</p>
        </div>

        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">Recent orders</h2>
            <Link href="/track-order" className="text-sm underline underline-offset-4">
              Track an order
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-muted">No orders found yet.</p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {orders.map((order) => (
                <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted">
                      {format(new Date(order.createdAt), "PP")} | {order.status}
                    </p>
                  </div>
                  <div className="font-semibold">{formatPrice(Number(order.total), order.currency)}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h3 className="font-display text-lg">Profile</h3>
            <p className="mt-2 text-sm text-muted">Update your personal details and preferences.</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h3 className="font-display text-lg">Addresses</h3>
            <p className="mt-2 text-sm text-muted">Manage shipping and billing addresses.</p>
          </div>
        </section>
      </div>
    </main>
  );
}


