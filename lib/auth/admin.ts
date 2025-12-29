import { getServerSession } from "next-auth/next";
import type { NextAuthOptions } from "next-auth";
import { authOptions } from "@/lib/auth/options";

export function parseAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null) {
  if (!email) return false;
  const allowlist = parseAdminEmails();
  return allowlist.includes(email.trim().toLowerCase());
}

export async function getAdminSession() {
  const session = await getServerSession(authOptions as NextAuthOptions);
  if (!session?.user?.email) return null;
  return isAdminEmail(session.user.email) ? session : null;
}
