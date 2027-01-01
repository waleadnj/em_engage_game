import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { config, emailIsOn } from "@/lib/config";
import { db } from "@/lib/db";
import { displayNameSchema } from "@/lib/validation";
import { recordEvent } from "@/server/events";
import { emailAdapter } from "@/server/integrations/email";

export const RESET_LINK_SECONDS = 60 * 60;

function createAuth() {
  const env = config();
  return betterAuth({
    appName: "Osprey Quest",
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    // GitHub Codespaces can report the page's address as localhost. See next.config.ts.
    trustedOrigins: env.APP_ENV === "development" ? ["http://localhost:3000", "https://localhost:3000"] : [],
    database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
    telemetry: { enabled: false },
    // Would let a browser set a display name without our checks. Names change through src/server/services/profile.ts.
    disabledPaths: ["/update-user"],
    user: {
      additionalFields: {
        // input: false means a browser can never set these.
        role: { type: "string", input: false, defaultValue: "STUDENT" },
        status: { type: "string", input: false, defaultValue: "ACTIVE" },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: emailIsOn(),
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: RESET_LINK_SECONDS,
      // Without email, src/server/services/people.ts makes the links instead.
      ...(emailIsOn() && {
        sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
          await emailAdapter().send({ to: user.email, subject: "Reset your Osprey Quest password", url });
        },
      }),
    },
    emailVerification: {
      // An account made while email was off is asked to confirm at its next sign-in after email is turned on.
      sendOnSignUp: emailIsOn(),
      sendOnSignIn: emailIsOn(),
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await emailAdapter().send({ to: user.email, subject: "Confirm your email for Osprey Quest", url });
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      // Off so that suspending an account takes effect on the next request.
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      // For each internet address. A whole campus or meeting room can share one, so these leave room for a group.
      customRules: {
        "/sign-up/email": { window: 60, max: 20 },
        "/sign-in/email": { window: 60, max: 40 },
        "/send-verification-email": { window: 60, max: 3 },
        "/request-password-reset": { window: 60, max: 3 },
        "/reset-password": { window: 60, max: 5 },
        "/change-password": { window: 60, max: 5 },
      },
    },
    advanced: {
      useSecureCookies: env.APP_URL.startsWith("https://"),
      ipAddress: { ipAddressHeaders: env.TRUSTED_IP_HEADER ? [env.TRUSTED_IP_HEADER] : [] },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            const name = displayNameSchema.safeParse(user.name);
            if (!name.success) {
              throw new APIError("BAD_REQUEST", { message: name.error.issues[0]?.message });
            }
            // The only choice a visitor has. Staff roles come from scripts/grant-role.ts.
            const role = ctx?.body?.accountType === "parent" ? "PARENT" : "STUDENT";
            return { data: { ...user, name: name.data, role } };
          },
          after: async (user) => {
            const isParent = (user as { role?: string }).role === "PARENT";
            await recordEvent(db, user.id, isParent ? "parent_account_registered" : "account_registered");
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const user = await db.user.findUnique({ where: { id: session.userId }, select: { status: true } });
            // Not found means the account is being created in this same transaction. New ones are always active.
            if (user && user.status !== "ACTIVE") {
              throw new APIError("FORBIDDEN", { message: "This account is not active. Please contact support." });
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export const auth = () => (instance ??= createAuth());
