import { AppError } from "@/lib/errors";
import { idSchema } from "@/lib/validation";
import { readPhoto } from "@/server/services/photos";
import { getActor } from "@/server/session";

const missing = () => new Response("Not found", { status: 404 });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [actor, id] = [await getActor(), idSchema.safeParse((await params).id)];
  if (!actor || !id.success) return missing();
  try {
    const photo = await readPhoto(actor, id.data);
    // A photo never changes, so a browser can keep it. Private: it was for this person.
    return new Response(photo, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400" } });
  } catch (error) {
    if (error instanceof AppError) return missing();
    throw error;
  }
}
