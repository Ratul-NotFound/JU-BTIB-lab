import { requireAdminPage } from "@/lib/auth-guard";
import { Role } from "@prisma/client";
import {
  getSiteSettings,
  getContentBlocks,
  getLandingPillarsSection,
  getHomepageSections,
  getAboutMilestonesSection,
  getAboutAchievementsSection,
  getAboutFacilitiesSection,
  getResearchCapabilitiesSection,
  getFacultyLeadershipSection,
  getLiquidTreeInnovationSection,
} from "@/server/queries/settings";
import { LandingEditorClient } from "@/components/admin/landing/landing-editor-client";

export const dynamic = "force-dynamic";

export default async function AdminLandingPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string }>;
}) {
  const user = await requireAdminPage([Role.SUPER_ADMIN, Role.EDITOR]);
  const resolvedParams = searchParams ? await searchParams : undefined;

  const [
    settings,
    blocks,
    landingPillars,
    homepageSections,
    aboutMilestones,
    aboutAchievements,
    aboutFacilities,
    researchCapabilities,
    leadership,
    liquidTree,
  ] = await Promise.all([
    getSiteSettings(),
    getContentBlocks(),
    getLandingPillarsSection(),
    getHomepageSections(),
    getAboutMilestonesSection(),
    getAboutAchievementsSection(),
    getAboutFacilitiesSection(),
    getResearchCapabilitiesSection(),
    getFacultyLeadershipSection(),
    getLiquidTreeInnovationSection(),
  ]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto">
      <LandingEditorClient
        initialSettings={settings}
        initialBlocks={blocks}
        initialLandingPillars={landingPillars}
        initialHomepageSections={homepageSections}
        initialAboutMilestones={aboutMilestones}
        initialAboutAchievements={aboutAchievements}
        initialAboutFacilities={aboutFacilities}
        initialResearchCapabilities={researchCapabilities}
        initialLeadership={leadership}
        initialLiquidTree={liquidTree}
        userRole={user.role}
        initialPage={resolvedParams?.page}
      />
    </div>
  );
}
