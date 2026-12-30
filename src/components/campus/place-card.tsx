import type { PlaceContent } from "@/lib/place-content";

/** What a player reads after landing. The place editor shows the same thing. */
export function PlaceCard({ place }: { place: PlaceContent }) {
  return (
    <>
      {place.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- already resized, and needs the viewer's sign-in
        <img src={`/photos/${place.photo.id}`} alt={place.photo.alt} className="mt-4 max-h-96 w-full rounded-lg object-cover" />
      )}
      <p className="mt-3 text-lg leading-relaxed">{place.about}</p>
      <p className="mt-3 text-lg leading-relaxed">
        <strong className="text-sun">Did you know?</strong> {place.funFact}
      </p>
    </>
  );
}
