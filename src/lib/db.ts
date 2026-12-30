import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

function createClient() {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
}

/** One client per process, reused across development reloads. */
export const db = (globalForDb.db ??= createClient());

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
