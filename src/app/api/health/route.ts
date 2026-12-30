import { databaseIsReachable } from "@/server/services/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await databaseIsReachable();
  return Response.json({ status: ok ? "ok" : "unavailable" }, { status: ok ? 200 : 503 });
}
