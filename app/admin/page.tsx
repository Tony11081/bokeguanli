import Link from "next/link";
import { getAuthSession } from "@/lib/auth/session";
import { isAdminEmail } from "@/lib/auth/admin";
import { AdminAuthState } from "@/components/admin/admin-auth-state";

export const metadata = {
  title: "Admin | UOOTD",
};

const cards = [
  { href: "/admin/categories", title: "Categories", description: "Organize collections and category hierarchy." },
  { href: "/admin/products", title: "Products", description: "Create, edit, and bulk update catalog items." },
  { href: "/admin/discounts", title: "Discounts", description: "Manage global, category, and product discounts." },
  { href: "/admin/orders", title: "Orders", description: "Review orders, update status, and export CSV." },
  { href: "/admin/requests", title: "Requests", description: "Send payment links for invoice mode orders." },
];

export default async function AdminOverviewPage() {
  const session = await getAuthSession();
  const isAdmin = isAdminEmail(session?.user?.email);

  if (!session?.user?.email) {
    return <AdminAuthState variant="signin" callbackUrl="/admin" />;
  }

  if (!isAdmin) {
    return <AdminAuthState variant="denied" />;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">Admin</p>
        <h1 className="font-display text-3xl">Overview</h1>
        <p className="text-sm text-muted">Quick access to commerce operations.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-border/80"
          >
            <h2 className="text-lg font-medium">{card.title}</h2>
            <p className="mt-2 text-sm text-muted">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
