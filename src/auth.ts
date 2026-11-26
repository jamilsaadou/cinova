import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logEvent } from "@/lib/audit";
import { checkRateLimit, rateLimit, clearRateLimit } from "@/lib/rate-limit";
import type { UserRole } from "@prisma/client";

// Anti brute-force : au plus 8 échecs par email sur 15 minutes.
const LOGIN_LIMIT = { max: 8, windowMs: 15 * 60 * 1000 };

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: async (creds) => {
        const parsed = credentialsSchema.safeParse(creds);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const limitKey = `login:${email}`;

        // Trop d'échecs récents : on refuse sans même interroger la base.
        if (!checkRateLimit(limitKey, LOGIN_LIMIT).allowed) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.isActive || !user.passwordHash) {
          rateLimit(limitKey, LOGIN_LIMIT);
          return null;
        }

        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) {
          rateLimit(limitKey, LOGIN_LIMIT);
          return null;
        }

        // Interdit la connexion tant que l'email n'est pas vérifié.
        if (!user.emailVerified) {
          rateLimit(limitKey, LOGIN_LIMIT);
          return null;
        }

        // Succès : on remet le compteur à zéro.
        clearRateLimit(limitKey);

        await logEvent({
          action: "LOGIN",
          actorEmail: user.email,
          actorRole: user.role,
          targetType: "USER",
          targetId: user.id,
          message: "Connexion",
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: UserRole }).role;
      }
      // Les droits et désactivations prennent effet sur les sessions déjà ouvertes.
      if (typeof token.id === "string") {
        const current = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, isActive: true, name: true, email: true },
        });
        if (!current?.isActive) return null;
        token.role = current.role;
        token.name = current.name;
        token.email = current.email;
      }
      return token;
    },
    session: ({ session, token }) => {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
      }
      return session;
    },
  },
});
