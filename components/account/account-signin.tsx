"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/lib/hooks/useToast";

type AccountSignInProps = {
  callbackUrl: string;
  emailEnabled: boolean;
  googleEnabled: boolean;
  passwordEnabled: boolean;
};

export function AccountSignIn({
  callbackUrl,
  emailEnabled,
  googleEnabled,
  passwordEnabled,
}: AccountSignInProps) {
  const [email, setEmail] = useState("");
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [password, setPassword] = useState("");
  const [loadingPassword, setLoadingPassword] = useState(false);
  const toast = useToast();

  const handleEmailSignIn = async () => {
    if (!emailEnabled) {
      toast.error("Email sign-in is not configured");
      return;
    }
    if (!email.trim()) {
      toast.error("Enter your email to continue");
      return;
    }
    setLoadingEmail(true);
    try {
      const result = await signIn("email", {
        email: email.trim(),
        callbackUrl,
        redirect: false,
      });
      if (result?.error) {
        throw new Error(result.error);
      }
      toast.success("Check your inbox for a sign-in link");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start email sign-in");
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!googleEnabled) {
      toast.error("Google sign-in is not configured");
      return;
    }
    setLoadingGoogle(true);
    try {
      await signIn("google", { callbackUrl });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start Google sign-in");
      setLoadingGoogle(false);
    }
  };

  const handlePasswordSignIn = async () => {
    if (!passwordEnabled) {
      toast.error("Password sign-in is not configured");
      return;
    }
    if (!password.trim()) {
      toast.error("Enter your password to continue");
      return;
    }
    const adminTarget = callbackUrl.startsWith("/admin") ? callbackUrl : "/admin";
    setLoadingPassword(true);
    try {
      const result = await signIn("credentials", {
        password: password.trim(),
        callbackUrl: adminTarget,
        redirect: false,
      });
      if (result?.error) {
        const message = result.error === "CredentialsSignin" ? "Invalid password" : result.error;
        throw new Error(message);
      }
      toast.success("Signed in");
      window.location.href = result?.url ?? adminTarget;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign in");
    } finally {
      setLoadingPassword(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-contrast px-4 py-4">
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-muted">
          <span>Admin access</span>
          <span>Password</span>
        </div>
        <Input
          label="Admin password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter admin password"
        />
        <Button
          type="button"
          className="w-full rounded-full"
          onClick={handlePasswordSignIn}
          loading={loadingPassword}
          disabled={!passwordEnabled}
        >
          Sign in with password
        </Button>
        {!passwordEnabled && (
          <p className="text-xs text-muted">Password sign-in is not configured yet.</p>
        )}
      </div>

      <div className="space-y-3">
        <Input
          label="Email"
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button
          type="button"
          className="w-full rounded-full"
          onClick={handleEmailSignIn}
          loading={loadingEmail}
          disabled={!emailEnabled}
        >
          Send magic link
        </Button>
        {!emailEnabled && (
          <p className="text-xs text-muted">Email sign-in is not configured yet.</p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-muted">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button
          type="button"
          variant="ghost"
          className="w-full rounded-full"
          onClick={handleGoogleSignIn}
          loading={loadingGoogle}
          disabled={!googleEnabled}
        >
          Continue with Google
        </Button>
        {!googleEnabled && (
          <p className="text-xs text-muted">Google sign-in is not configured yet.</p>
        )}
      </div>
    </div>
  );
}
