"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { MediaPicker } from "@/components/admin/media-picker";
import { updateContentBlock } from "@/server/actions/settings";
import {
  type LiquidTreeInnovationData,
  DEFAULT_LIQUID_TREE_INNOVATION,
  type ResearchCapabilitiesSectionData,
  type ResearchCapabilityItem,
  DEFAULT_RESEARCH_CAPABILITIES,
} from "@/types/settings-sections";
import {
  AdvancedToggle,
  CollapsibleItemCard,
  ConfirmActionDialog,
  FieldLabel,
  PageDestinationSelect,
  SectionBlock,
  StickySaveBar,
} from "@/components/admin/settings/primitives";
import { Image as ImageIcon, Plus, RotateCcw, X } from "lucide-react";

interface ResearchBaseline {
  liquidTree: LiquidTreeInnovationData;
  capabilities: ResearchCapabilitiesSectionData;
}

function normalizeLiquidTree(data?: LiquidTreeInnovationData | null): LiquidTreeInnovationData {
  const source = data || DEFAULT_LIQUID_TREE_INNOVATION;
  return {
    badge: source.badge || DEFAULT_LIQUID_TREE_INNOVATION.badge,
    locationBadge: source.locationBadge || DEFAULT_LIQUID_TREE_INNOVATION.locationBadge,
    title: source.title || DEFAULT_LIQUID_TREE_INNOVATION.title,
    description: source.description || DEFAULT_LIQUID_TREE_INNOVATION.description,
    microalgaeSpecies:
      source.microalgaeSpecies || DEFAULT_LIQUID_TREE_INNOVATION.microalgaeSpecies,
    volumetricCapacity:
      source.volumetricCapacity || DEFAULT_LIQUID_TREE_INNOVATION.volumetricCapacity,
    treesEquivalent:
      source.treesEquivalent || DEFAULT_LIQUID_TREE_INNOVATION.treesEquivalent,
    coverImage: source.coverImage || DEFAULT_LIQUID_TREE_INNOVATION.coverImage,
    unitTag: source.unitTag || DEFAULT_LIQUID_TREE_INNOVATION.unitTag,
    dossierLink: source.dossierLink || DEFAULT_LIQUID_TREE_INNOVATION.dossierLink,
  };
}

function normalizeCapabilities(
  data?: ResearchCapabilitiesSectionData | null
): ResearchCapabilitiesSectionData {
  const source = data && Array.isArray(data.items) ? data : DEFAULT_RESEARCH_CAPABILITIES;
  return {
    sectionTitle: source.sectionTitle || DEFAULT_RESEARCH_CAPABILITIES.sectionTitle,
    sectionSubtitle:
      source.sectionSubtitle || DEFAULT_RESEARCH_CAPABILITIES.sectionSubtitle,
    items: source.items.map((item, idx) => ({
      ...item,
      id: item.id || `cap-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

export function ResearchPageEditor({
  initialLiquidTree,
  initialCapabilities,
  onDirtyChange,
}: {
  initialLiquidTree?: LiquidTreeInnovationData | null;
  initialCapabilities?: ResearchCapabilitiesSectionData | null;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const buildBaseline = React.useCallback((): ResearchBaseline => {
    return {
      liquidTree: normalizeLiquidTree(initialLiquidTree),
      capabilities: normalizeCapabilities(initialCapabilities),
    };
  }, [initialLiquidTree, initialCapabilities]);

  const [baseline, setBaseline] = React.useState<ResearchBaseline>(buildBaseline);
  const [liquidTree, setLiquidTree] = React.useState<LiquidTreeInnovationData>(
    baseline.liquidTree
  );
  const [capabilities, setCapabilities] = React.useState<ResearchCapabilitiesSectionData>(
    baseline.capabilities
  );
  const [expandedCapId, setExpandedCapId] = React.useState<string | null>(null);
  const [confirmResetCaps, setConfirmResetCaps] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const liquidTreeDirty =
    JSON.stringify(liquidTree) !== JSON.stringify(baseline.liquidTree);
  const capabilitiesDirty =
    JSON.stringify(capabilities) !== JSON.stringify(baseline.capabilities);
  const isDirty = liquidTreeDirty || capabilitiesDirty;
  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = buildBaseline();
    setBaseline(next);
    setLiquidTree(next.liquidTree);
    setCapabilities(next.capabilities);
  }, [buildBaseline]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setLiquidTree(baseline.liquidTree);
    setCapabilities(baseline.capabilities);
    toast("Unsaved Research Page changes discarded", "info");
  };

  const updateCapability = (idx: number, patch: Partial<ResearchCapabilityItem>) => {
    setCapabilities((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const moveCapability = (idx: number, dir: "up" | "down") => {
    const target = dir === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= capabilities.items.length) return;
    setCapabilities((prev) => {
      const next = [...prev.items];
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        items: next.map((item, i) => ({ ...item, order: i + 1 })),
      };
    });
  };

  const addCapability = () => {
    const id = `cap-${Date.now()}`;
    setCapabilities((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          title: "New Analytical Capability",
          description: "Describe the instrument or laboratory methodology.",
          order: prev.items.length + 1,
        },
      ],
    }));
    setExpandedCapId(id);
  };

  const removeCapability = (idx: number) => {
    setCapabilities((prev) => ({
      ...prev,
      items: prev.items
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, order: i + 1 })),
    }));
  };

  const handleSaveAll = async () => {
    if (liquidTreeDirty && !liquidTree.title.trim()) {
      toast("Liquid-Tree project title is required", "error");
      return;
    }
    if (capabilitiesDirty && capabilities.items.some((c) => !c.title.trim())) {
      toast("Every capability card needs a title", "error");
      return;
    }

    setIsSaving(true);
    try {
      const tasks: Promise<unknown>[] = [];

      if (liquidTreeDirty) {
        tasks.push(
          updateContentBlock({
            key: "innovation.liquid_tree",
            title: "Flagship Innovation: Liquid-Tree Urban Photobioreactor",
            content: liquidTree,
          })
        );
      }

      if (capabilitiesDirty) {
        tasks.push(
          updateContentBlock({
            key: "research.capabilities",
            title: "Methodological Core & Technical Capabilities",
            content: capabilities,
          })
        );
      }

      await Promise.all(tasks);
      setBaseline({ liquidTree, capabilities });
      toast("Research Page changes saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : "Failed to save Research Page",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Flagship Innovation: Liquid-Tree */}
      <SectionBlock
        title="Flagship Innovation: Liquid-Tree Photobioreactor"
        description="The featured 250L microalgae carbon-capture showcase on the Research Scope page."
        badge="Featured Spotlight"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <FieldLabel>Project Title</FieldLabel>
              <Input
                value={liquidTree.title}
                onChange={(e) =>
                  setLiquidTree((lt) => ({ ...lt, title: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel>Overview &amp; Purpose</FieldLabel>
              <Textarea
                rows={3}
                value={liquidTree.description}
                onChange={(e) =>
                  setLiquidTree((lt) => ({ ...lt, description: e.target.value }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <FieldLabel>Microalgae Species</FieldLabel>
                <Input
                  value={liquidTree.microalgaeSpecies}
                  onChange={(e) =>
                    setLiquidTree((lt) => ({ ...lt, microalgaeSpecies: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Working Capacity</FieldLabel>
                <Input
                  value={liquidTree.volumetricCapacity}
                  onChange={(e) =>
                    setLiquidTree((lt) => ({ ...lt, volumetricCapacity: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Tree Equivalency</FieldLabel>
                <Input
                  value={liquidTree.treesEquivalent}
                  onChange={(e) =>
                    setLiquidTree((lt) => ({ ...lt, treesEquivalent: e.target.value }))
                  }
                />
              </div>
            </div>

            <PageDestinationSelect
              label="Read More Button Destination"
              value={liquidTree.dossierLink}
              onChange={(next) =>
                setLiquidTree((lt) => ({ ...lt, dossierLink: next }))
              }
            />

            <AdvancedToggle label="Show optional badges & unit tag">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <FieldLabel>Feature Badge</FieldLabel>
                  <Input
                    value={liquidTree.badge}
                    onChange={(e) =>
                      setLiquidTree((lt) => ({ ...lt, badge: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <FieldLabel>Location Badge</FieldLabel>
                  <Input
                    value={liquidTree.locationBadge}
                    onChange={(e) =>
                      setLiquidTree((lt) => ({ ...lt, locationBadge: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <FieldLabel>Unit Tag</FieldLabel>
                  <Input
                    value={liquidTree.unitTag}
                    onChange={(e) =>
                      setLiquidTree((lt) => ({ ...lt, unitTag: e.target.value }))
                    }
                  />
                </div>
              </div>
            </AdvancedToggle>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <FieldLabel>Photobioreactor Photo</FieldLabel>
            {liquidTree.coverImage ? (
              <div className="space-y-2">
                <div className="relative aspect-[16/10] w-full rounded-md overflow-hidden border border-[var(--border)] bg-black/15">
                  <Image
                    src={liquidTree.coverImage}
                    alt={liquidTree.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLiquidTree((lt) => ({ ...lt, coverImage: "" }))}
                  className="text-xs text-red-500 hover:text-red-600 w-full"
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  <span>Remove Photo</span>
                </Button>
              </div>
            ) : (
              <div className="p-6 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/30 flex flex-col items-center justify-center min-h-[140px] text-xs text-[var(--text-muted)]">
                <ImageIcon className="w-8 h-8 mb-2 opacity-40" />
                <span>No photo chosen</span>
              </div>
            )}
            <MediaPicker
              label="Choose or Upload Photo"
              value={liquidTree.coverImage}
              onChange={(url) => setLiquidTree((lt) => ({ ...lt, coverImage: url }))}
              folder="research"
            />
          </div>
        </div>
      </SectionBlock>

      {/* 2. Analytical Capabilities & Instruments */}
      <SectionBlock
        title="Analytical Capabilities & Instruments"
        description="Cards explaining your laboratory methods, equipment suites, and technical pipelines."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmResetCaps(true)}
              className="min-h-[36px] gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={addCapability}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Capability</span>
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <FieldLabel>Section Title</FieldLabel>
            <Input
              value={capabilities.sectionTitle}
              onChange={(e) =>
                setCapabilities((c) => ({ ...c, sectionTitle: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Intro Sentence</FieldLabel>
            <Input
              value={capabilities.sectionSubtitle}
              onChange={(e) =>
                setCapabilities((c) => ({ ...c, sectionSubtitle: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          {capabilities.items.map((cap, idx) => (
            <CollapsibleItemCard
              key={cap.id}
              index={idx}
              title={cap.title}
              subtitle={cap.description}
              iconKey="microscope"
              isExpanded={expandedCapId === cap.id}
              onToggle={() =>
                setExpandedCapId((cur) => (cur === cap.id ? null : cap.id))
              }
              onMoveUp={() => moveCapability(idx, "up")}
              onMoveDown={() => moveCapability(idx, "down")}
              onDelete={() => removeCapability(idx)}
              canMoveUp={idx > 0}
              canMoveDown={idx < capabilities.items.length - 1}
            >
              <div className="space-y-1.5">
                <FieldLabel>Capability or Instrument Name</FieldLabel>
                <Input
                  value={cap.title}
                  onChange={(e) => updateCapability(idx, { title: e.target.value })}
                  placeholder="e.g. Kinetic Fermentation Modeling"
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Methodology &amp; Scope</FieldLabel>
                <Textarea
                  rows={3}
                  value={cap.description}
                  onChange={(e) =>
                    updateCapability(idx, { description: e.target.value })
                  }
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
        saveLabel="Save Research Page"
      />

      <ConfirmActionDialog
        open={confirmResetCaps}
        onOpenChange={setConfirmResetCaps}
        title="Restore default capabilities?"
        description="This replaces the capability cards with the original defaults. You can still discard before saving."
        confirmLabel="Restore Defaults"
        variant="default"
        onConfirm={() => setCapabilities(DEFAULT_RESEARCH_CAPABILITIES)}
      />
    </div>
  );
}
