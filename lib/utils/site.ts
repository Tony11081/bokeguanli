import { isProd } from "@/lib/utils/env";

export const BRAND_NAME = "NEWUOOTD";
export const DEFAULT_OG_IMAGE = "/og-default.svg";

function normalizeUrl(value: string) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

export function getSiteUrl(fallback?: string) {
  const defaultUrl = isProd ? "https://moppetbrandname.shop" : "http://localhost:3000";
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXTAUTH_URL ?? fallback ?? defaultUrl;
  try {
    return normalizeUrl(new URL(raw).origin);
  } catch {
    return normalizeUrl(defaultUrl);
  }
}

export function absoluteUrl(path = "/", fallback?: string) {
  return new URL(path, getSiteUrl(fallback)).toString();
}
