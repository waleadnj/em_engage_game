import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Generating the client needs no database, so a missing URL is only an error when migrating.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
