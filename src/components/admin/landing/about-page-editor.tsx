"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { MediaPicker } from "@/components/admin/media-picker";
import { patchSiteSettings, updateContentBlock } from "@/server/actions/settings";
import {
  type AboutMilestonesSectionData,
  type AboutMilestoneItem,
  DEFAULT_ABOUT_MILESTONES,
  type AboutAchievementsSectionData,
  type AboutAchievementItem,
  DEFAULT_ABOUT_ACHIEVEMENTS,
  type AboutFacilitiesSectionData,
  type AboutFacilityItem,
  DEFAULT_ABOUT_FACILITIES,
} from "@/types/settings-sections";
import {
  canEditSiteSettings,
  getBlockText,
  type ContentBlockRecord,
  type SiteSettingsRecord,
} from "@/components/admin/settings/types";
import {
  ABOUT_ICON_OPTIONS,
  AdvancedToggle,
  CollapsibleItemCard,
  ConfirmActionDialog,
  FieldLabel,
  SectionBlock,
  StickySaveBar,
  VisualIconPicker,
} from "@/components/admin/settings/primitives";
import { Image as ImageIcon, Plus, RotateCcw, X } from "lucide-react";

interface AboutBaseline {
  aboutHeroImage: string;
  history: string;
  mission: string;
  vision: string;
  achievementsSummary: string;
  milestones: AboutMilestonesSectionData;
  achievements: AboutAchievementsSectionData;
  facilities: AboutFacilitiesSectionData;
}

const FACILITY_ICON_OPTIONS = ABOUT_ICON_OPTIONS.filter((opt) =>
  ["flask", "cpu", "microscope", "layers", "sparkles"].includes(opt.value)
);

function normalizeMilestones(data?: AboutMilestonesSectionData | null): AboutMilestonesSectionData {
  const source = data && Array.isArray(data.items) ? data : DEFAULT_ABOUT_MILESTONES;
  return {
    sectionTitle: source.sectionTitle || DEFAULT_ABOUT_MILESTONES.sectionTitle,
    sectionSubtitle: source.sectionSubtitle || DEFAULT_ABOUT_MILESTONES.sectionSubtitle,
    items: source.items.map((item, idx) => ({
      ...item,
      id: item.id || `m-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

function normalizeAchievements(
  data?: AboutAchievementsSectionData | null
): AboutAchievementsSectionData {
  const source = data && Array.isArray(data.items) ? data : DEFAULT_ABOUT_ACHIEVEMENTS;
  return {
    sectionTitle: source.sectionTitle || DEFAULT_ABOUT_ACHIEVEMENTS.sectionTitle,
    sectionSubtitle: source.sectionSubtitle || DEFAULT_ABOUT_ACHIEVEMENTS.sectionSubtitle,
    items: source.items.map((item, idx) => ({
      ...item,
      id: item.id || `ach-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

function normalizeFacilities(data?: AboutFacilitiesSectionData | null): AboutFacilitiesSectionData {
  const source = data && Array.isArray(data.items) ? data : DEFAULT_ABOUT_FACILITIES;
  return {
    sectionTitle: source.sectionTitle || DEFAULT_ABOUT_FACILITIES.sectionTitle,
    sectionSubtitle: source.sectionSubtitle || DEFAULT_ABOUT_FACILITIES.sectionSubtitle,
    items: source.items.map((item, idx) => ({
      ...item,
      id: item.id || `fac-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

export function AboutPageEditor({
  settings,
  blocks,
  initialMilestones,
  initialAchievements,
  initialFacilities,
  userRole,
  onDirtyChange,
}: {
  settings: SiteSettingsRecord | null;
  blocks: ContentBlockRecord[];
  initialMilestones?: AboutMilestonesSectionData | null;
  initialAchievements?: AboutAchievementsSectionData | null;
  initialFacilities?: AboutFacilitiesSectionData | null;
  userRole: Role;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const canEditSettings = canEditSiteSettings(userRole);

  const buildBaseline = React.useCallback((): AboutBaseline => {
    return {
      aboutHeroImage: settings?.aboutHeroImage || "",
      history: getBlockText(blocks, "about.history"),
      mission: getBlockText(blocks, "about.mission"),
      vision: getBlockText(blocks, "about.vision"),
      achievementsSummary: getBlockText(blocks, "about.achievements.summary"),
      milestones: normalizeMilestones(initialMilestones),
      achievements: normalizeAchievements(initialAchievements),
      facilities: normalizeFacilities(initialFacilities),
    };
  }, [settings, blocks, initialMilestones, initialAchievements, initialFacilities]);

  const [baseline, setBaseline] = React.useState<AboutBaseline>(buildBaseline);

  const [aboutHeroImage, setAboutHeroImage] = React.useState(baseline.aboutHeroImage);
  const [history, setHistory] = React.useState(baseline.history);
  const [mission, setMission] = React.useState(baseline.mission);
  const [vision, setVision] = React.useState(baseline.vision);
  const [achievementsSummary, setAchievementsSummary] = React.useState(
    baseline.achievementsSummary
  );
  const [milestones, setMilestones] = React.useState(baseline.milestones);
  const [achievements, setAchievements] = React.useState(baseline.achievements);
  const [facilities, setFacilities] = React.useState(baseline.facilities);

  const [expandedMilestoneId, setExpandedMilestoneId] = React.useState<string | null>(null);
  const [expandedAchievementId, setExpandedAchievementId] = React.useState<string | null>(null);
  const [expandedFacilityId, setExpandedFacilityId] = React.useState<string | null>(null);
  const [resetTarget, setResetTarget] = React.useState<
    "milestones" | "achievements" | "facilities" | null
  >(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const heroImageDirty = canEditSettings && aboutHeroImage !== baseline.aboutHeroImage;
  const historyDirty = history !== baseline.history;
  const missionDirty = mission !== baseline.mission;
  const visionDirty = vision !== baseline.vision;
  const summaryDirty = achievementsSummary !== baseline.achievementsSummary;
  const milestonesDirty =
    JSON.stringify(milestones) !== JSON.stringify(baseline.milestones);
  const achievementsDirty =
    JSON.stringify(achievements) !== JSON.stringify(baseline.achievements);
  const facilitiesDirty =
    JSON.stringify(facilities) !== JSON.stringify(baseline.facilities);

  const isDirty =
    heroImageDirty ||
    historyDirty ||
    missionDirty ||
    visionDirty ||
    summaryDirty ||
    milestonesDirty ||
    achievementsDirty ||
    facilitiesDirty;

  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = buildBaseline();
    setBaseline(next);
    setAboutHeroImage(next.aboutHeroImage);
    setHistory(next.history);
    setMission(next.mission);
    setVision(next.vision);
    setAchievementsSummary(next.achievementsSummary);
    setMilestones(next.milestones);
    setAchievements(next.achievements);
    setFacilities(next.facilities);
  }, [buildBaseline]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setAboutHeroImage(baseline.aboutHeroImage);
    setHistory(baseline.history);
    setMission(baseline.mission);
    setVision(baseline.vision);
    setAchievementsSummary(baseline.achievementsSummary);
    setMilestones(baseline.milestones);
    setAchievements(baseline.achievements);
    setFacilities(baseline.facilities);
    toast("Unsaved About Page changes discarded", "info");
  };

  // Generic reorder helper
  function moveArrayItem<T>(arr: T[], idx: number, dir: "up" | "down"): T[] {
    const target = dir === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= arr.length) return arr;
    const next = [...arr];
    [next[idx], next[target]] = [next[target], next[idx]];
    return next;
  }

  // Milestone handlers
  const updateMilestone = (idx: number, patch: Partial<AboutMilestoneItem>) => {
    setMilestones((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const addMilestone = () => {
    const id = `m-${Date.now()}`;
    setMilestones((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          year: String(new Date().getFullYear()),
          title: "New Lab Milestone",
          tag: "Milestone",
          description: "Describe what was achieved during this year.",
          order: prev.items.length + 1,
        },
      ],
    }));
    setExpandedMilestoneId(id);
  };

  // Achievement stat handlers
  const updateAchievement = (idx: number, patch: Partial<AboutAchievementItem>) => {
    setAchievements((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const addAchievement = () => {
    const id = `ach-${Date.now()}`;
    setAchievements((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          metric: "10+",
          label: "New Impact Stat",
          detail: "Short explanation of this achievement.",
          iconKey: "award",
          order: prev.items.length + 1,
        },
      ],
    }));
    setExpandedAchievementId(id);
  };

  // Facility handlers
  const updateFacility = (idx: number, patch: Partial<AboutFacilityItem>) => {
    setFacilities((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const addFacility = () => {
    const id = `fac-${Date.now()}`;
    setFacilities((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          title: "New Laboratory Suite",
          description: "Describe the instruments and research work in this room.",
          iconKey: "flask",
          order: prev.items.length + 1,
        },
      ],
    }));
    setExpandedFacilityId(id);
  };

  const handleSaveAll = async () => {
    if (milestonesDirty && milestones.items.some((m) => !m.year.trim() || !m.title.trim())) {
      toast("Every timeline milestone needs a year and title", "error");
      return;
    }
    if (achievementsDirty && achievements.items.some((a) => !a.metric.trim() || !a.label.trim())) {
      toast("Every impact stat needs a number/value and label", "error");
      return;
    }
    if (facilitiesDirty && facilities.items.some((f) => !f.title.trim())) {
      toast("Every facility card needs a name", "error");
      return;
    }

    setIsSaving(true);
    try {
      const tasks: Promise<unknown>[] = [];

      if (heroImageDirty && canEditSettings) {
        tasks.push(
          patchSiteSettings({
            aboutHeroImage: aboutHeroImage.trim() || null,
          })
        );
      }

      if (historyDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.history",
            title: "Laboratory History & Founding",
            content: { text: history },
          })
        );
      }
      if (missionDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.mission",
            title: "Mission Statement",
            content: { text: mission },
          })
        );
      }
      if (visionDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.vision",
            title: "Vision",
            content: { text: vision },
          })
        );
      }
      if (summaryDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.achievements.summary",
            title: "Key Achievements & Milestones Summary",
            content: { text: achievementsSummary },
          })
        );
      }
      if (milestonesDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.milestones",
            title: "About Page History Timeline",
            content: milestones,
          })
        );
      }
      if (achievementsDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.achievements",
            title: "About Page Key Achievements",
            content: achievements,
          })
        );
      }
      if (facilitiesDirty) {
        tasks.push(
          updateContentBlock({
            key: "about.facilities",
            title: "About Page Facilities Showcase",
            content: facilities,
          })
        );
      }

      await Promise.all(tasks);

      setBaseline({
        aboutHeroImage,
        history,
        mission,
        vision,
        achievementsSummary,
        milestones,
        achievements,
        facilities,
      });
      toast("About Page changes saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Failed to save About Page", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Facility Header Banner */}
      <SectionBlock
        title="About Page Header Photo"
        description="The wide laboratory banner photo shown at the top of the About the Lab page."
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
        action={
          canEditSettings && aboutHeroImage ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setAboutHeroImage("")}
              className="text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              <span>Remove Photo</span>
            </Button>
          ) : undefined
        }
      >
        {aboutHeroImage ? (
          <div className="relative aspect-[21/9] max-h-64 w-full rounded-md overflow-hidden border border-[var(--border)] bg-black/15">
            <Image
              src={aboutHeroImage}
              alt="About page facility banner"
              fill
              className="object-cover"
            />
          </div>
        ) : (
          <div className="p-8 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/30 flex flex-col items-center justify-center text-center text-xs text-[var(--text-muted)]">
            <ImageIcon className="w-8 h-8 mb-2 opacity-40" />
            <span>Using default cleanroom facility banner photo.</span>
          </div>
        )}

        {canEditSettings && (
          <MediaPicker
            label="Choose or Upload Facility Banner Photo"
            value={aboutHeroImage}
            onChange={setAboutHeroImage}
            folder="facilities"
          />
        )}
      </SectionBlock>

      {/* 2. Lab Story, Mission & Vision */}
      <SectionBlock
        title="Lab Story, Mission & Vision"
        description="Core narrative text explaining the laboratory's founding story, mission, and long-term goals."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabel hint="Displayed in the main history & overview section on /about.">
              Our Story &amp; Founding History
            </FieldLabel>
            <Textarea
              rows={4}
              value={history}
              onChange={(e) => setHistory(e.target.value)}
              placeholder="Established in 2012..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FieldLabel>Mission Statement</FieldLabel>
              <Textarea
                rows={4}
                value={mission}
                onChange={(e) => setMission(e.target.value)}
                placeholder="To harness indigenous bioresources..."
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel>Vision Statement</FieldLabel>
              <Textarea
                rows={4}
                value={vision}
                onChange={(e) => setVision(e.target.value)}
                placeholder="To be a center of excellence..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <FieldLabel hint="Short overview paragraph summarizing major laboratory achievements.">
              Key Achievements Summary
            </FieldLabel>
            <Textarea
              rows={3}
              value={achievementsSummary}
              onChange={(e) => setAchievementsSummary(e.target.value)}
            />
          </div>
        </div>
      </SectionBlock>

      {/* 3. Lab History Timeline */}
      <SectionBlock
        title="Lab History Timeline"
        description="Year-by-year milestones showing how the laboratory grew over time."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTarget("milestones")}
              className="min-h-[36px] gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={addMilestone}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Milestone</span>
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <FieldLabel>Timeline Section Title</FieldLabel>
            <Input
              value={milestones.sectionTitle}
              onChange={(e) =>
                setMilestones((m) => ({ ...m, sectionTitle: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Intro Sentence</FieldLabel>
            <Input
              value={milestones.sectionSubtitle}
              onChange={(e) =>
                setMilestones((m) => ({ ...m, sectionSubtitle: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          {milestones.items.map((item, idx) => (
            <CollapsibleItemCard
              key={item.id}
              index={idx}
              title={`${item.year} — ${item.title}`}
              subtitle={item.description}
              badge={item.tag}
              isExpanded={expandedMilestoneId === item.id}
              onToggle={() =>
                setExpandedMilestoneId((cur) => (cur === item.id ? null : item.id))
              }
              onMoveUp={() =>
                setMilestones((m) => ({
                  ...m,
                  items: moveArrayItem(m.items, idx, "up").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onMoveDown={() =>
                setMilestones((m) => ({
                  ...m,
                  items: moveArrayItem(m.items, idx, "down").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onDelete={() =>
                setMilestones((m) => ({
                  ...m,
                  items: m.items
                    .filter((_, i) => i !== idx)
                    .map((x, i) => ({ ...x, order: i + 1 })),
                }))
              }
              canMoveUp={idx > 0}
              canMoveDown={idx < milestones.items.length - 1}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <FieldLabel>Year</FieldLabel>
                  <Input
                    value={item.year}
                    onChange={(e) => updateMilestone(idx, { year: e.target.value })}
                    placeholder="2024"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <FieldLabel>Milestone Title</FieldLabel>
                  <Input
                    value={item.title}
                    onChange={(e) => updateMilestone(idx, { title: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <FieldLabel>What Happened</FieldLabel>
                <Textarea
                  rows={2}
                  value={item.description}
                  onChange={(e) => updateMilestone(idx, { description: e.target.value })}
                />
              </div>
              <AdvancedToggle label="Show optional milestone badge">
                <FieldLabel>Milestone Tag</FieldLabel>
                <Input
                  value={item.tag}
                  onChange={(e) => updateMilestone(idx, { tag: e.target.value })}
                  placeholder="e.g. Flagship Innovation"
                />
              </AdvancedToggle>
            </CollapsibleItemCard>
          ))}
        </div>
      </SectionBlock>

      {/* 4. Impact Numbers & Stats */}
      <SectionBlock
        title="Impact Numbers & Stats"
        description="Highlight numbers showing lab history, scholars trained, and major outputs."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTarget("achievements")}
              className="min-h-[36px] gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={addAchievement}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Stat</span>
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <FieldLabel>Impact Section Title</FieldLabel>
            <Input
              value={achievements.sectionTitle}
              onChange={(e) =>
                setAchievements((a) => ({ ...a, sectionTitle: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Intro Sentence</FieldLabel>
            <Input
              value={achievements.sectionSubtitle}
              onChange={(e) =>
                setAchievements((a) => ({ ...a, sectionSubtitle: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          {achievements.items.map((item, idx) => (
            <CollapsibleItemCard
              key={item.id}
              index={idx}
              title={`${item.metric} — ${item.label}`}
              subtitle={item.detail}
              iconKey={item.iconKey}
              isExpanded={expandedAchievementId === item.id}
              onToggle={() =>
                setExpandedAchievementId((cur) => (cur === item.id ? null : item.id))
              }
              onMoveUp={() =>
                setAchievements((a) => ({
                  ...a,
                  items: moveArrayItem(a.items, idx, "up").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onMoveDown={() =>
                setAchievements((a) => ({
                  ...a,
                  items: moveArrayItem(a.items, idx, "down").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onDelete={() =>
                setAchievements((a) => ({
                  ...a,
                  items: a.items
                    .filter((_, i) => i !== idx)
                    .map((x, i) => ({ ...x, order: i + 1 })),
                }))
              }
              canMoveUp={idx > 0}
              canMoveDown={idx < achievements.items.length - 1}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <FieldLabel hint="Short number or value (e.g. 50+, 250 L, 2012)">
                    Headline Number
                  </FieldLabel>
                  <Input
                    value={item.metric}
                    onChange={(e) => updateAchievement(idx, { metric: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <FieldLabel>Stat Label</FieldLabel>
                  <Input
                    value={item.label}
                    onChange={(e) => updateAchievement(idx, { label: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Supporting Detail</FieldLabel>
                <Textarea
                  rows={2}
                  value={item.detail}
                  onChange={(e) => updateAchievement(idx, { detail: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Icon</FieldLabel>
                <VisualIconPicker
                  value={item.iconKey}
                  onChange={(next) =>
                    updateAchievement(idx, {
                      iconKey: next as AboutAchievementItem["iconKey"],
                    })
                  }
                  options={ABOUT_ICON_OPTIONS}
                />
              </div>
            </CollapsibleItemCard>
          ))}
        </div>
      </SectionBlock>

      {/* 5. Core Lab Facilities */}
      <SectionBlock
        title="Core Lab Facilities"
        description="Dedicated rooms, cleanrooms, and specialized research suites described on the About page."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTarget("facilities")}
              className="min-h-[36px] gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={addFacility}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Facility</span>
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <FieldLabel>Facilities Section Title</FieldLabel>
            <Input
              value={facilities.sectionTitle}
              onChange={(e) =>
                setFacilities((f) => ({ ...f, sectionTitle: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Intro Sentence</FieldLabel>
            <Input
              value={facilities.sectionSubtitle}
              onChange={(e) =>
                setFacilities((f) => ({ ...f, sectionSubtitle: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          {facilities.items.map((item, idx) => (
            <CollapsibleItemCard
              key={item.id}
              index={idx}
              title={item.title}
              subtitle={item.description}
              iconKey={item.iconKey}
              isExpanded={expandedFacilityId === item.id}
              onToggle={() =>
                setExpandedFacilityId((cur) => (cur === item.id ? null : item.id))
              }
              onMoveUp={() =>
                setFacilities((f) => ({
                  ...f,
                  items: moveArrayItem(f.items, idx, "up").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onMoveDown={() =>
                setFacilities((f) => ({
                  ...f,
                  items: moveArrayItem(f.items, idx, "down").map((x, i) => ({
                    ...x,
                    order: i + 1,
                  })),
                }))
              }
              onDelete={() =>
                setFacilities((f) => ({
                  ...f,
                  items: f.items
                    .filter((_, i) => i !== idx)
                    .map((x, i) => ({ ...x, order: i + 1 })),
                }))
              }
              canMoveUp={idx > 0}
              canMoveDown={idx < facilities.items.length - 1}
            >
              <div className="space-y-1.5">
                <FieldLabel>Facility Name</FieldLabel>
                <Input
                  value={item.title}
                  onChange={(e) => updateFacility(idx, { title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Description</FieldLabel>
                <Textarea
                  rows={2}
                  value={item.description}
                  onChange={(e) => updateFacility(idx, { description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Icon</FieldLabel>
                <VisualIconPicker
                  value={item.iconKey}
                  onChange={(next) =>
                    updateFacility(idx, {
                      iconKey: next as AboutFacilityItem["iconKey"],
                    })
                  }
                  options={FACILITY_ICON_OPTIONS}
                />
              </div>
            </CollapsibleItemCard>
          ))}
        </div>
      </SectionBlock>

      <StickySaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSaveAll}
        onDiscard={handleDiscard}
        saveLabel="Save About Page"
      />

      <ConfirmActionDialog
        open={resetTarget !== null}
        onOpenChange={(open) => !open && setResetTarget(null)}
        title="Restore default items?"
        description="This replaces this section's current list with the original defaults. You can still discard before saving."
        confirmLabel="Restore Defaults"
        variant="default"
        onConfirm={() => {
          if (resetTarget === "milestones") setMilestones(DEFAULT_ABOUT_MILESTONES);
          if (resetTarget === "achievements") setAchievements(DEFAULT_ABOUT_ACHIEVEMENTS);
          if (resetTarget === "facilities") setFacilities(DEFAULT_ABOUT_FACILITIES);
        }}
      />
    </div>
  );
}
