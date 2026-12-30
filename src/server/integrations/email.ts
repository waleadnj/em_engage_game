import { config } from "@/lib/config";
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

export function emailAdapter(): EmailAdapter {
  return { "dev-outbox": devOutbox }[config().EMAIL_ADAPTER];
}
