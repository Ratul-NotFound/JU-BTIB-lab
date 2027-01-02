"use client";

import * as React from "react";
import Link from "next/link";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  type LandingPillarsSectionData,
  type HomepageSectionsData,
  type AboutMilestonesSectionData,
  type AboutAchievementsSectionData,
  type AboutFacilitiesSectionData,
  type ResearchCapabilitiesSectionData,
  type FacultyLeadershipContentData,
  type LiquidTreeInnovationData,
} from "@/types/settings-sections";
import {
  type ContentBlockRecord,
  type EditorPageId,
  type SiteSettingsRecord,
} from "@/components/admin/settings/types";
import { ConfirmActionDialog } from "@/components/admin/settings/primitives";
import { HomePageEditor } from "./home-page-editor";
import { AboutPageEditor } from "./about-page-editor";
import { ResearchPageEditor } from "./research-page-editor";
import { LeadershipEditor } from "./leadership-editor";
import {
  ExternalLink,
  FlaskConical,
  Home,
  Info,
  Settings,
  UserCheck,
} from "lucide-react";

interface PageOption {
  id: EditorPageId;
  label: string;
  hint: string;
  liveHref: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PAGE_OPTIONS: PageOption[] = [
  {
    id: "home",
    label: "Home Page",
    hint: "Hero, Pillars & Gallery",
    liveHref: "/",
    icon: Home,
  },
  {
    id: "about",
    label: "About Page",
    hint: "Story, Stats & Facilities",
    liveHref: "/about",
    icon: Info,
  },
  {
    id: "research",
    label: "Research Page",
    hint: "Liquid-Tree & Capabilities",
    liveHref: "/research",
    icon: FlaskConical,
  },
  {
    id: "leadership",
    label: "Leadership Spotlight",
    hint: "Principal Investigator",
    liveHref: "/about",
    icon: UserCheck,
  },
];

function normalizePage(raw?: string): EditorPageId {
  if (raw === "about") return "about";
  if (raw === "research" || raw === "research_page" || raw === "innovation") {
    return "research";
  }
  if (raw === "leadership") return "leadership";
  return "home";
}

export function LandingEditorClient({
  initialSettings,
  initialBlocks,
  initialLandingPillars,
  initialHomepageSections,
  initialAboutMilestones,
  initialAboutAchievements,
  initialAboutFacilities,
  initialResearchCapabilities,
  initialLeadership,
  initialLiquidTree,
  userRole,
  initialPage,
}: {
  initialSettings: SiteSettingsRecord | null;
  initialBlocks: ContentBlockRecord[];
  initialLandingPillars?: LandingPillarsSectionData | null;
  initialHomepageSections?: HomepageSectionsData | null;
  initialAboutMilestones?: AboutMilestonesSectionData | null;
  initialAboutAchievements?: AboutAchievementsSectionData | null;
  initialAboutFacilities?: AboutFacilitiesSectionData | null;
  initialResearchCapabilities?: ResearchCapabilitiesSectionData | null;
  initialLeadership?: FacultyLeadershipContentData | null;
  initialLiquidTree?: LiquidTreeInnovationData | null;
  userRole: Role;
  initialPage?: string;
}) {
  const [activePage, setActivePage] = React.useState<EditorPageId>(() =>
    normalizePage(initialPage)
  );
  const [isDirty, setIsDirty] = React.useState(false);
  const [pendingPage, setPendingPage] = React.useState<EditorPageId | null>(null);

  React.useEffect(() => {
    if (initialPage && !isDirty) {
      setActivePage(normalizePage(initialPage));
    }
  }, [initialPage, isDirty]);

  React.useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const currentOption =
    PAGE_OPTIONS.find((opt) => opt.id === activePage) || PAGE_OPTIONS[0];

  const switchToPage = (nextPage: EditorPageId) => {
    if (nextPage === activePage) return;
    if (isDirty) {
      setPendingPage(nextPage);
      return;
    }
    setActivePage(nextPage);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/landing?page=${nextPage}`);
    }
  };

  const confirmSwitchPage = () => {
    if (!pendingPage) return;
    const target = pendingPage;
    setPendingPage(null);
    setIsDirty(false);
    setActivePage(target);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/landing?page=${target}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-[var(--border)] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Landing Page Customization
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Update headlines, photos, and sections shown on your public website pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/admin/settings">
            <Button variant="outline" size="sm" className="min-h-[40px] gap-1.5 text-xs">
              <Settings className="w-3.5 h-3.5" />
              <span>Site Settings</span>
            </Button>
          </Link>
          <a
            href={currentOption.liveHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[40px] gap-1.5 text-xs border-[var(--bio-teal)]/40 text-[var(--bio-teal)] hover:bg-[var(--bio-teal)]/10"
            >
              <span>View Live {currentOption.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </a>
        </div>
      </div>

      {/* Layout: Page Navigator + Focused Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Page Navigator */}
        <aside className="lg:col-span-3 lg:sticky lg:top-20">
          <nav
            aria-label="Website pages"
            className="grid grid-cols-2 lg:grid-cols-1 gap-2"
          >
            {PAGE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = activePage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => switchToPage(opt.id)}
                  className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors min-h-[56px] ${
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--text-primary)] shadow-2xs"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)]"
                        : "bg-[var(--surface-raised)] text-[var(--text-muted)]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{opt.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {opt.hint}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Page Editor */}
        <div className="lg:col-span-9 min-w-0">
          {activePage === "home" && (
            <HomePageEditor
              settings={initialSettings}
              initialPillars={initialLandingPillars}
              initialHomepageSections={initialHomepageSections}
              userRole={userRole}
              onDirtyChange={setIsDirty}
            />
          )}

          {activePage === "about" && (
            <AboutPageEditor
              settings={initialSettings}
              blocks={initialBlocks}
              initialMilestones={initialAboutMilestones}
              initialAchievements={initialAboutAchievements}
              initialFacilities={initialAboutFacilities}
              userRole={userRole}
              onDirtyChange={setIsDirty}
            />
          )}

          {activePage === "research" && (
            <ResearchPageEditor
              initialLiquidTree={initialLiquidTree}
              initialCapabilities={initialResearchCapabilities}
              onDirtyChange={setIsDirty}
            />
          )}

          {activePage === "leadership" && (
            <LeadershipEditor
              initialLeadership={initialLeadership}
              onDirtyChange={setIsDirty}
            />
          )}
        </div>
      </div>

      <ConfirmActionDialog
        open={pendingPage !== null}
        onOpenChange={(open) => !open && setPendingPage(null)}
        title="Discard unsaved changes?"
        description="You have unsaved edits on this page. Switching now will discard those edits."
        confirmLabel="Discard & Switch"
        cancelLabel="Stay Here"
        variant="danger"
        onConfirm={confirmSwitchPage}
      />
    </div>
  );
}
