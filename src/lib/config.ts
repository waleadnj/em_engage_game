import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const schema = z
  .object({
    // Defaults to production so that a missing value can never enable development features.
    APP_ENV: z.enum(["development", "production"]).default("production"),
    APP_URL: z.url().transform((url) => url.replace(/\/$/, "")),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
    EMAIL_ADAPTER: z.enum(["off", "smtp", "dev-outbox"]),
    SMTP_HOST: optionalText,
    SMTP_PORT: z
      .string()
      .optional()
      .transform((value) => Number(value || 587))
      .pipe(z.number("must be a number").int().min(1).max(65535)),
    SMTP_USER: optionalText,
    SMTP_PASSWORD: optionalText,
    EMAIL_FROM: optionalText.pipe(z.email("must be an email address").optional()),
    CRM_ADAPTER: z.enum(["mock"]).default("mock"),
    TRUSTED_IP_HEADER: optionalText,
  })
  .superRefine((env, ctx) => {
    if (env.EMAIL_ADAPTER === "smtp") {
      for (const name of ["SMTP_HOST", "EMAIL_FROM"] as const) {
        if (!env[name]) ctx.addIssue({ code: "custom", path: [name], message: "is required when EMAIL_ADAPTER is smtp" });
      }
      if (!env.SMTP_USER !== !env.SMTP_PASSWORD) {
        ctx.addIssue({ code: "custom", path: ["SMTP_USER"], message: "and SMTP_PASSWORD must be given together" });
      }
    }
    if (env.APP_ENV !== "production") return;
    if (!env.APP_URL.startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "must use https in production" });
    }
    if (env.EMAIL_ADAPTER === "dev-outbox") {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_ADAPTER"],
        message: "dev-outbox is not allowed in production. Use off or smtp",
      });
    }
    if (!env.TRUSTED_IP_HEADER) {
      // Without it every visitor shares one sign-in limit, and one person could lock everyone out.
      ctx.addIssue({ code: "custom", path: ["TRUSTED_IP_HEADER"], message: "is required in production" });
    }
  });

export type Config = z.output<typeof schema>;

export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Names and reasons only. Values may be secrets.
    const problems = result.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${problems.join("\n")}`);
  }
  return result.data;
}

let cached: Config | undefined;

/** Read lazily so that building the app does not need real settings. */
export function config(): Config {
  return (cached ??= parseConfig(process.env));
}

/** When off, accounts work without confirming an email, and administrators hand out password reset links. */
export const emailIsOn = () => config().EMAIL_ADAPTER !== "off";

export const isDevelopment = () => config().APP_ENV === "development";
