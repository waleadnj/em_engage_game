import { createTransport, type Transporter } from "nodemailer";
import { config, type Config } from "@/lib/config";
import { db } from "@/lib/db";

export type LinkEmail = { to: string; subject: string; url: string };

export interface EmailAdapter {
  send(email: LinkEmail): Promise<void>;
}

/** Stores messages instead of sending them. Configuration refuses this adapter in production. */
const devOutbox: EmailAdapter = {
  async send(email) {
    await db.devEmail.create({ data: email });
  },
};

/** Nothing should try to send while email is off, so an attempt is a mistake worth hearing about. */
const off: EmailAdapter = {
  async send() {
    throw new Error("Email is turned off.");
  },
};

/** The connection is always encrypted: from the start on port 465, and before signing in on any other. */
export function smtpOptions(env: Config) {
  const secure = env.SMTP_PORT === 465;
  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure,
    requireTLS: !secure,
    ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  };
}

let transport: Transporter | undefined;
const smtp: EmailAdapter = {
  async send({ to, subject, url }) {
    transport ??= createTransport(smtpOptions(config()));
    const text = `${subject}\n\nOpen this link:\n${url}\n\nIf you weren't expecting this, you can ignore it.\n`;
    await transport.sendMail({ from: { name: "Osprey Quest", address: config().EMAIL_FROM! }, to, subject, text });
  },
};

export function emailAdapter(): EmailAdapter {
  return { off, smtp, "dev-outbox": devOutbox }[config().EMAIL_ADAPTER];
}
