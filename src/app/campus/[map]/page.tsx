import { notFound } from "next/navigation";
import { CampusExplorer } from "@/components/campus/campus-explorer";
import { listCampusProgress } from "@/server/services/campus";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Explore campus" };

export default async function CampusMapPage({ params }: { params: Promise<{ map: string }> }) {
  const actor = await requirePlayer();
  if (!(await getSettings()).campusEnabled) notFound();
  const { map: id } = await params;
  const campus = (await listCampusProgress(actor)).find(({ map }) => map.id === id);
  if (!campus) notFound();
  return <CampusExplorer key={id} map={campus.map} places={campus.places} initialFound={campus.found} initialSolved={campus.solved} />;
}
