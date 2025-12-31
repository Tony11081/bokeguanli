import Link from "next/link";

export const metadata = {
  title: "Share",
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-10 sm:px-6 md:px-8">
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">Share</p>
        <h1 className="font-display text-3xl">Sharing is almost ready</h1>
        <p className="text-sm text-muted">
          We&apos;re preparing an editorial share flow. For now, you can copy the URL directly.
        </p>
        <div className="pt-4">
          <Link href="/" className="text-sm underline underline-offset-4">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}


