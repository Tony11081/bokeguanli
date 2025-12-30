import { PrismaAdapter } from "@next-auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import EmailProvider from "next-auth/providers/email";
import GoogleProvider from "next-auth/providers/google";
import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

const emailServer = process.env.EMAIL_SERVER ?? "smtp://localhost:1025";
const adminEmail = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)[0];
const adminPassword = process.env.ADMIN_PASSWORD ?? "";

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "database",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/account",
  },
  providers: [
    CredentialsProvider({
      name: "Password",
      credentials: {
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        if (!adminEmail || !adminPassword) return null;
        const passwordInput = credentials?.password ?? "";
        if (!passwordInput) return null;
        const inputBuffer = Buffer.from(passwordInput);
        const secretBuffer = Buffer.from(adminPassword);
        if (inputBuffer.length !== secretBuffer.length) return null;
        if (!timingSafeEqual(inputBuffer, secretBuffer)) return null;

        const user = await prisma.user.upsert({
          where: { email: adminEmail },
          create: { email: adminEmail, name: "Admin" },
          update: {},
        });

        return {
          id: user.id,
          name: user.name ?? "Admin",
          email: user.email,
        };
      },
    }),
    EmailProvider({
      server: emailServer,
      from: process.env.EMAIL_FROM ?? "UOOTD <no-reply@uootd.com>",
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  callbacks: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    session: async ({ session, user }: { session: any; user: any }) => {
      if (session.user) {
        session.user.id = user.id;
        session.user.name = user.name;
        session.user.email = user.email;
        session.user.image = user.image;
      }
      return session;
    },
  },
} satisfies Record<string, unknown>;
