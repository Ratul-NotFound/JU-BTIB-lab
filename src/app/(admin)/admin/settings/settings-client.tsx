"use client";

import * as React from "react";
import Link from "next/link";
import { Role } from "@prisma/client";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  type ContentBlockRecord,
  type SiteSettingsRecord,
} from "@/components/admin/settings/types";
import { ConfirmActionDialog } from "@/components/admin/settings/primitives";
import { LabProfileTab } from "@/components/admin/settings/lab-profile-tab";
import { BrandingMediaTab } from "@/components/admin/settings/branding-media-tab";
import { SecurityTab } from "@/components/admin/settings/security-tab";
import { ArrowRight, Sparkles } from "lucide-react";

type SettingsTabId = "profile" | "branding" | "security";

const TABS = [
  { id: "profile", label: "Lab Profile & Contact" },
  { id: "branding", label: "Logos & Campus Photo" },
  { id: "security", label: "Account Security" },
];

export function SettingsClient({
  initialSettings,
  initialBlocks,
  userRole,
  initialTab = "profile",
}: {
  initialSettings: SiteSettingsRecord | null;
  initialBlocks: ContentBlockRecord[];
  userRole: Role;
  initialTab?: SettingsTabId;
}) {
  const [activeTab, setActiveTab] = React.useState<SettingsTabId>(initialTab);
  const [isDirty, setIsDirty] = React.useState(false);
  const [pendingTab, setPendingTab] = React.useState<SettingsTabId | null>(null);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  React.useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const handleTabChange = (next: string) => {
    const target = next as SettingsTabId;
    if (target === activeTab) return;
    if (isDirty) {
      setPendingTab(target);
      return;
    }
    setActiveTab(target);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/settings?tab=${target}`);
    }
  };

  const confirmTabSwitch = () => {
    if (!pendingTab) return;
    const target = pendingTab;
    setPendingTab(null);
    setIsDirty(false);
    setActiveTab(target);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/settings?tab=${target}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-[var(--border)] pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Site Settings
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Manage global lab contact details, official brand logos, and your admin password.
          </p>
        </div>

        <Link href="/admin/landing" className="shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[40px] gap-2 text-xs border-[var(--brand-primary)]/30 text-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/10"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Edit Website Pages &amp; Sections</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      <Tabs tabs={TABS} activeTab={activeTab} onTabChange={handleTabChange} />

      {activeTab === "profile" && (
        <LabProfileTab
          settings={initialSettings}
          blocks={initialBlocks}
          userRole={userRole}
          onDirtyChange={setIsDirty}
        />
      )}

      {activeTab === "branding" && (
        <BrandingMediaTab
          settings={initialSettings}
          userRole={userRole}
          onDirtyChange={setIsDirty}
        />
      )}

      {activeTab === "security" && <SecurityTab />}

      <ConfirmActionDialog
        open={pendingTab !== null}
        onOpenChange={(open) => !open && setPendingTab(null)}
        title="Discard unsaved changes?"
        description="You have unsaved changes in this tab. Switching tabs now will discard them."
        confirmLabel="Discard & Switch"
        cancelLabel="Stay Here"
        variant="danger"
        onConfirm={confirmTabSwitch}
      />
    </div>
  );
}
