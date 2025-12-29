import { Suspense } from "react";
import { RequestsClient } from "@/components/admin/requests-client";

export const metadata = {
  title: "Admin - Requests | UOOTD",
};

export default function AdminRequestsPage() {
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-8 sm:px-6 md:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Admin</p>
          <h1 className="font-display text-3xl leading-tight">Pending payment links</h1>
          <p className="text-sm text-muted">
            Paste a PayPal invoice URL or hosted payment link. Protected by admin token.
          </p>
        </div>
        <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
          <RequestsClient />
        </Suspense>
      </div>
    </main>
  );
}
