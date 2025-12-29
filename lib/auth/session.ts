import { getServerSession } from "next-auth/next";
import { authOptions } from "./options";

export function getAuthSession() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return getServerSession(authOptions as any);
}
