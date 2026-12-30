import { redirect } from "next/navigation";
import { crmAdapter } from "@/server/integrations/crm";
import { can, homePath } from "@/server/permissions";
import { getOverview } from "@/server/services/reports";
import { requireActor } from "@/server/session";

export const metadata = { title: "Overview" };

export default async function AdminPage() {
  const actor = await requireActor();
  if (!can(actor, "report:aggregate")) redirect(homePath(actor));
  const overview = await getOverview(actor);
  const totals = [
    { label: "Registered participants", value: overview.registered, note: "Student and parent accounts, all time" },
    { label: "Active in 7 days", value: overview.active7, note: "Registered, played or earned something" },
    { label: "Active in 30 days", value: overview.active30, note: "Registered, played or earned something" },
  ];
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <h1>Overview</h1>
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        {totals.map(({ label, value, note }) => (
          <div key={label} className="panel flex flex-col p-5">
            <dt className="font-semibold">{label}</dt>
            <dd className="font-display text-4xl font-extrabold">{value}</dd>
            <dd className="mt-1 text-sm text-moss">{note}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10" id="missions">
        Missions
      </h2>
      <p className="mt-1 text-moss">Completion rate is people who finished divided by people who started, all time.</p>
      <div className="panel mt-4 overflow-x-auto" role="region" aria-labelledby="missions" tabIndex={0}>
        <table className="w-full min-w-lg text-left">
          <thead className="border-b border-line text-sm">
            <tr>
              {["Mission", "Status", "Started", "Completed", "Completion rate"].map((heading) => (
                <th key={heading} scope="col" className="px-5 py-3 font-semibold">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {overview.missions.map((mission) => (
              <tr key={mission.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-5 py-3 font-medium">
                  {mission.title}
                </th>
                <td className="px-5 py-3">{mission.status === "PUBLISHED" ? "Published" : mission.status === "DRAFT" ? "Draft" : "Archived"}</td>
                <td className="px-5 py-3">{mission.started}</td>
                <td className="px-5 py-3">{mission.completed}</td>
                <td className="px-5 py-3">{mission.completionRate === null ? "No starts yet" : `${mission.completionRate}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10">Slate</h2>
      <p className="mt-1">
        <strong>{crmAdapter().describeConnection().label}.</strong>{" "}
        <span className="text-moss">Application, deposit and enrollment figures are not available.</span>
      </p>
    </div>
  );
}
