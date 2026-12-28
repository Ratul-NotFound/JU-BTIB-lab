import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getResearchAreas } from "@/server/queries/research-areas";
import { ResearchAreasClient } from "./areas-client";

export const dynamic = "force-dynamic";

export default async function AdminResearchAreasPage() {
  await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const areas = await getResearchAreas(true);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <ResearchAreasClient initialData={areas} />
    </div>
  );
}
