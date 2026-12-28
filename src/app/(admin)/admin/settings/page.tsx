import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import { getSiteSettings, getContentBlocks } from "@/server/queries/settings";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

const LANDING_TAB_REDIRECTS: Record<string, string> = {
  landing: "/admin/landing?page=home",
  home: "/admin/landing?page=home",
  about: "/admin/landing?page=about",
  research_page: "/admin/landing?page=research",
  innovation: "/admin/landing?page=research",
  leadership: "/admin/landing?page=leadership",
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const user = await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawTab = resolvedParams?.tab;

  if (rawTab && LANDING_TAB_REDIRECTS[rawTab]) {
    redirect(LANDING_TAB_REDIRECTS[rawTab]);
  }

  const normalizedTab =
    rawTab === "imagery" || rawTab === "branding"
      ? "branding"
      : rawTab === "security"
      ? "security"
      : "profile";

  const [settings, blocks] = await Promise.all([
    getSiteSettings(),
    getContentBlocks(),
  ]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto">
      <SettingsClient
        initialSettings={settings}
        initialBlocks={blocks}
        userRole={user.role}
        initialTab={normalizedTab}
      />
    </div>
  );
}
