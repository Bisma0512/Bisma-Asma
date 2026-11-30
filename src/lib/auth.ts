import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import { brandedEmail, sendEmail } from "@/lib/email";
import { deviceLabel, logActivity } from "@/lib/activity";

const googleEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
    sendResetPassword: async ({ user, url }) => {
      const { html, text } = brandedEmail({
        heading: "Reset your password",
        paragraphs: [
          `Hi ${user.name},`,
          "We received a request to reset the password for your B&A Beauty account. Click the button below to choose a new password. This link expires in 1 hour.",
          "If you didn't ask for this, you can safely ignore this email — your password won't change.",
        ],
        cta: { label: "Reset password", url },
      });
      await logActivity(user.id, "PASSWORD_RESET", "Requested a password reset email");
      await sendEmail({
        to: user.email,
        subject: "Reset your B&A Beauty password",
        html,
        text,
      });
    },
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID as string,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
          prompt: "select_account",
        },
      }
    : undefined,
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await logActivity(user.id, "SIGNUP", "Created an account");
        },
      },
    },
    session: {
      create: {
        // Suspended customers cannot sign in.
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isSuspended: true },
          });
          if (user?.isSuspended) return false;
        },
        after: async (session) => {
          await prisma.user
            .update({ where: { id: session.userId }, data: { lastLoginAt: new Date() } })
            .catch(() => undefined);
          await logActivity(
            session.userId,
            "LOGIN",
            `Signed in · ${deviceLabel(session.userAgent)}`,
            { ipAddress: session.ipAddress, userAgent: session.userAgent }
          );
        },
      },
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "USER",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  trustedOrigins: [
    process.env.BETTER_AUTH_URL || "http://localhost:3000",
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ].filter(Boolean),
});

export const isGoogleAuthEnabled = googleEnabled;

export type Session = typeof auth.$Infer.Session;
