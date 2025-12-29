import Link from "next/link";

type AdminAuthStateProps = {
  variant: "signin" | "denied";
  callbackUrl?: string;
};

export function AdminAuthState({ variant, callbackUrl }: AdminAuthStateProps) {
  const isSignin = variant === "signin";
  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
      <p className="text-xs uppercase tracking-[0.2em] text-muted">Admin</p>
      <h1 className="font-display text-3xl">{isSignin ? "Sign in required" : "Access denied"}</h1>
      <p className="text-sm text-muted">
        {isSignin
          ? "Please sign in with an admin account to access this page."
          : "This account does not have admin permissions."}
      </p>
      <div className="pt-4">
        {isSignin ? (
          <Link
            href={`/api/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl ?? "/admin")}`}
            className="rounded-full border border-border px-4 py-2 text-sm font-medium"
          >
            Sign in
          </Link>
        ) : (
          <Link href="/" className="text-sm underline underline-offset-4">
            Back to home
          </Link>
        )}
      </div>
    </div>
  );
}
