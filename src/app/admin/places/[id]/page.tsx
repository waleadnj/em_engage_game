import { notFound } from "next/navigation";
import { PlaceEditor } from "@/components/admin/place-editor";
import { AppError } from "@/lib/errors";
import { slugSchema } from "@/lib/validation";
import { getPlace } from "@/server/services/places";
import { requireActor } from "@/server/session";

export const metadata = { title: "Edit place" };

export default async function EditPlacePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const id = slugSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const place = await getPlace(actor, id.data).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return <PlaceEditor key={place.id} place={place} />;
}
