import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getPublications } from "@/server/queries/publications";
import { PublicationsClient } from "./publications-client";

export const dynamic = "force-dynamic";

export default async function AdminPublicationsPage() {
  await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const publications = await getPublications({ includeUnpublished: true });

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <PublicationsClient initialData={publications} />
    </div>
  );
}
