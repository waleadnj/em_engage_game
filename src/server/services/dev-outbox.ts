import { isDevelopment } from "@/lib/config";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function readDevOutbox() {
  if (!isDevelopment()) throw new AppError("NOT_FOUND", "Page not found.");
  return db.devEmail.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
}
