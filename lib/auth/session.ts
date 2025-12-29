import { getServerSession } from "next-auth/next";
import type { NextAuthOptions } from "next-auth";
import { authOptions } from "./options";

export function getAuthSession() {
  return getServerSession(authOptions as NextAuthOptions);
}
