import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { can, homePath } from "@/server/permissions";
import { requireActor } from "@/server/session";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requireActor();
  if (!can(actor, "content:write")) redirect(homePath(actor));
  const links = [
    can(actor, "report:aggregate") && { href: "/admin", label: "Overview" },
    { href: "/admin/trails", label: "Trails" },
    { href: "/admin/places", label: "Places" },
    { href: "/admin/stages", label: "Stages" },
    can(actor, "content:publish") && { href: "/admin/badges", label: "Badges" },
    can(actor, "content:publish") && { href: "/admin/settings", label: "Settings" },
    can(actor, "people:manage") && { href: "/admin/people", label: "People" },
  ].filter((link) => link !== false);
  return (
    <div className="office min-h-full">
      <AdminNav links={links} />
      <div className="mx-auto max-w-5xl px-5 py-10">{children}</div>
    </div>
  );
}
