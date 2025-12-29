import { Suspense } from "react";
import { RequestsClient } from "@/components/admin/requests-client";
import { getAuthSession } from "@/lib/auth/session";
import { isAdminEmail } from "@/lib/auth/admin";
import { AdminAuthState } from "@/components/admin/admin-auth-state";

export const metadata = {
  title: "Admin - Requests | UOOTD",
};

export default async function AdminRequestsPage() {
  const session = await getAuthSession();
  const isAdmin = isAdminEmail(session?.user?.email);

  if (!session?.user?.email) {
    return <AdminAuthState variant="signin" callbackUrl="/admin/requests" />;
  }

  if (!isAdmin) {
    return <AdminAuthState variant="denied" />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">Admin</p>
        <h1 className="font-display text-3xl leading-tight">Pending payment links</h1>
        <p className="text-sm text-muted">
          Paste a PayPal invoice URL or hosted payment link. Admin access required.
        </p>
      </div>
      <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
        <RequestsClient />
      </Suspense>
    </div>
  );
}
