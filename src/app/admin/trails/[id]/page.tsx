import { notFound } from "next/navigation";
import { TrailEditor } from "@/components/admin/trail-editor";
import { AppError } from "@/lib/errors";
import { idSchema } from "@/lib/validation";
import { listStages } from "@/server/services/stages";
import { getTrail } from "@/server/services/trails";
import { requireActor } from "@/server/session";

export const metadata = { title: "Edit trail" };

export default async function EditTrailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [trail, stages] = await Promise.all([getTrail(actor, id.data), listStages(actor)]).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return <TrailEditor key={trail.id} trail={trail} stages={stages.map(({ id, name }) => ({ id, name }))} />;
}
