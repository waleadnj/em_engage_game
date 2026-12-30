import sharp from "sharp";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { placeContentSchema } from "@/lib/place-content";
import { can, requirePermission, type Actor } from "@/server/permissions";

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const WIDEST = 1200;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Saves a photo as a new, smaller picture made from the original's pixels. That drops anything
 * hidden in the file, such as where it was taken, and refuses files that only claim to be photos.
 */
export async function savePhoto(actor: Actor, file: Blob): Promise<string> {
  requirePermission(actor, "content:write");
  if (file.size === 0) throw new AppError("INVALID", "Choose a photo first.");
  if (file.size > MAX_PHOTO_BYTES) throw new AppError("INVALID", "That photo is over 8 MB. Choose a smaller one.");
  const photo = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000, failOn: "error" });
  const unreadable = () => new AppError("INVALID", "We couldn't read that file. Use a JPEG, PNG or WebP photo.");
  // Goes by the file's contents, not its name.
  const { format } = await photo.metadata().catch(() => ({ format: undefined }));
  if (!format || !["jpeg", "png", "webp"].includes(format)) throw unreadable();
  const { data, info } = await photo
    // Turned the right way up first, because the note that says which way is dropped too.
    .rotate()
    .resize({ width: WIDEST, height: WIDEST, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw unreadable();
    });
  await removeUnusedPhotos();
  const { id } = await db.photo.create({
    data: { data: new Uint8Array(data), width: info.width, height: info.height },
    select: { id: true },
  });
  return id;
}

/** Players see photos only on places that are published. Staff see them all. */
export async function readPhoto(actor: Actor, id: string): Promise<Uint8Array<ArrayBuffer>> {
  if (!can(actor, "content:write")) {
    requirePermission(actor, "game:play");
    const shown = await db.campusPlace.count({ where: { hidden: false, published: { path: ["photo", "id"], equals: id } } });
    if (shown === 0) throw new AppError("NOT_FOUND", "Photo not found.");
  }
  const photo = await db.photo.findUnique({ where: { id }, select: { data: true } });
  if (!photo) throw new AppError("NOT_FOUND", "Photo not found.");
  return photo.data;
}

/** Clears out photos no place uses any more. Recent ones may belong to a draft that isn't saved yet. */
async function removeUnusedPhotos() {
  const places = await db.campusPlace.findMany({ select: { published: true, draft: true } });
  const used = places
    .flatMap(({ published, draft }) => [published, draft])
    .flatMap((content) => (content ? (placeContentSchema.parse(content).photo?.id ?? []) : []));
  await db.photo.deleteMany({ where: { id: { notIn: used }, createdAt: { lt: new Date(Date.now() - DAY) } } });
}
