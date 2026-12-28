import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { MediaClient } from "./media-client";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const media = await db.media.findMany({
    orderBy: { createdAt: "desc" },
    take: 250,
  });

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <MediaClient initialData={media} />
    </div>
  );
}
