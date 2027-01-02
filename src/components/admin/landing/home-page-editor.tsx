"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { MediaPicker } from "@/components/admin/media-picker";
import { patchSiteSettings, updateContentBlock } from "@/server/actions/settings";
import {
  type LandingPillarItem,
  type LandingPillarsSectionData,
  DEFAULT_LANDING_PILLARS,
  type HomepageSectionsData,
  type HomepageGalleryPreviewItem,
  DEFAULT_HOMEPAGE_SECTIONS,
} from "@/types/settings-sections";
import {
  canEditSiteSettings,
  DEFAULT_HERO_SLIDES,
  parseHeroSlides,
  type HeroSlideItem,
  type SiteSettingsRecord,
} from "@/components/admin/settings/types";
import {
  AdvancedToggle,
  CollapsibleItemCard,
  ConfirmActionDialog,
  FieldLabel,
  PageDestinationSelect,
  PILLAR_ICON_OPTIONS,
  SectionBlock,
  StickySaveBar,
  VisualIconPicker,
} from "@/components/admin/settings/primitives";
import { Plus, RotateCcw } from "lucide-react";

interface HomeBaseline {
  heroHeading: string;
  heroSubheading: string;
  tagline: string;
  slides: { src: string; alt: string }[];
  pillars: LandingPillarsSectionData;
  sections: HomepageSectionsData;
}

function normalizePillars(data?: LandingPillarsSectionData | null): LandingPillarsSectionData {
  const source = data && Array.isArray(data.items) ? data : DEFAULT_LANDING_PILLARS;
  return {
    sectionTitle: source.sectionTitle || DEFAULT_LANDING_PILLARS.sectionTitle,
    sectionSubtitle: source.sectionSubtitle || DEFAULT_LANDING_PILLARS.sectionSubtitle,
    sectionBadge: source.sectionBadge || DEFAULT_LANDING_PILLARS.sectionBadge || "Core Research Pillars",
    actionText: source.actionText || DEFAULT_LANDING_PILLARS.actionText || "Explore history & vision",
    actionLink: source.actionLink || DEFAULT_LANDING_PILLARS.actionLink || "/about",
    items: source.items.map((item, idx) => ({
      ...item,
      id: item.id || `pillar-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

function normalizeSections(data?: HomepageSectionsData | null): HomepageSectionsData {
  const source = data || DEFAULT_HOMEPAGE_SECTIONS;
  const cards = Array.isArray(source.galleryCards)
    ? source.galleryCards
    : DEFAULT_HOMEPAGE_SECTIONS.galleryCards;
  return {
    disciplinesTitle: source.disciplinesTitle || DEFAULT_HOMEPAGE_SECTIONS.disciplinesTitle,
    disciplinesSubtitle: source.disciplinesSubtitle || DEFAULT_HOMEPAGE_SECTIONS.disciplinesSubtitle,
    disciplinesLinkText: source.disciplinesLinkText || DEFAULT_HOMEPAGE_SECTIONS.disciplinesLinkText,
    disciplinesLinkHref: source.disciplinesLinkHref || DEFAULT_HOMEPAGE_SECTIONS.disciplinesLinkHref,
    projectsTitle: source.projectsTitle || DEFAULT_HOMEPAGE_SECTIONS.projectsTitle,
    projectsSubtitle: source.projectsSubtitle || DEFAULT_HOMEPAGE_SECTIONS.projectsSubtitle,
    projectsLinkText: source.projectsLinkText || DEFAULT_HOMEPAGE_SECTIONS.projectsLinkText,
    projectsLinkHref: source.projectsLinkHref || DEFAULT_HOMEPAGE_SECTIONS.projectsLinkHref,
    galleryTitle: source.galleryTitle || DEFAULT_HOMEPAGE_SECTIONS.galleryTitle,
    gallerySubtitle: source.gallerySubtitle || DEFAULT_HOMEPAGE_SECTIONS.gallerySubtitle,
    galleryLinkText: source.galleryLinkText || DEFAULT_HOMEPAGE_SECTIONS.galleryLinkText,
    galleryLinkHref: source.galleryLinkHref || DEFAULT_HOMEPAGE_SECTIONS.galleryLinkHref,
    galleryCards: cards.map((c, idx) => ({
      ...c,
      id: c.id || `preview-${idx + 1}`,
      order: idx + 1,
    })),
  };
}

export function HomePageEditor({
  settings,
  initialPillars,
  initialHomepageSections,
  userRole,
  onDirtyChange,
}: {
  settings: SiteSettingsRecord | null;
  initialPillars?: LandingPillarsSectionData | null;
  initialHomepageSections?: HomepageSectionsData | null;
  userRole: Role;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const canEditSettings = canEditSiteSettings(userRole);

  const buildBaseline = React.useCallback((): HomeBaseline => {
    const slides = parseHeroSlides(settings).map((s) => ({ src: s.src, alt: s.alt }));
    return {
      heroHeading: settings?.heroHeading || "",
      heroSubheading: settings?.heroSubheading || "",
      tagline: settings?.tagline || "",
      slides,
      pillars: normalizePillars(initialPillars),
      sections: normalizeSections(initialHomepageSections),
    };
  }, [settings, initialPillars, initialHomepageSections]);

  const [baseline, setBaseline] = React.useState<HomeBaseline>(buildBaseline);

  // Hero state
  const [heroHeading, setHeroHeading] = React.useState(baseline.heroHeading);
  const [heroSubheading, setHeroSubheading] = React.useState(baseline.heroSubheading);
  const [tagline, setTagline] = React.useState(baseline.tagline);
  const [heroSlides, setHeroSlides] = React.useState<HeroSlideItem[]>(() =>
    baseline.slides.map((s, idx) => ({ id: `slide-${idx}`, src: s.src, alt: s.alt }))
  );

  // Pillars state
  const [pillars, setPillars] = React.useState<LandingPillarsSectionData>(baseline.pillars);

  // Homepage headings & gallery state
  const [sections, setSections] = React.useState<HomepageSectionsData>(baseline.sections);

  // UI state
  const [expandedSlideId, setExpandedSlideId] = React.useState<string | null>(null);
  const [expandedPillarId, setExpandedPillarId] = React.useState<string | null>(null);
  const [expandedGalleryId, setExpandedGalleryId] = React.useState<string | null>(null);
  const [confirmResetSlides, setConfirmResetSlides] = React.useState(false);
  const [confirmResetPillars, setConfirmResetPillars] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const currentSlidesClean = React.useMemo(
    () => heroSlides.map((s) => ({ src: s.src.trim(), alt: s.alt.trim() })),
    [heroSlides]
  );

  const heroDirty = React.useMemo(() => {
    if (!canEditSettings) return false;
    return (
      heroHeading !== baseline.heroHeading ||
      heroSubheading !== baseline.heroSubheading ||
      tagline !== baseline.tagline ||
      JSON.stringify(currentSlidesClean) !== JSON.stringify(baseline.slides)
    );
  }, [canEditSettings, heroHeading, heroSubheading, tagline, currentSlidesClean, baseline]);

  const pillarsDirty = React.useMemo(
    () => JSON.stringify(pillars) !== JSON.stringify(baseline.pillars),
    [pillars, baseline.pillars]
  );

  const sectionsDirty = React.useMemo(
    () => JSON.stringify(sections) !== JSON.stringify(baseline.sections),
    [sections, baseline.sections]
  );

  const isDirty = heroDirty || pillarsDirty || sectionsDirty;
  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = buildBaseline();
    setBaseline(next);
    setHeroHeading(next.heroHeading);
    setHeroSubheading(next.heroSubheading);
    setTagline(next.tagline);
    setHeroSlides(next.slides.map((s, idx) => ({ id: `slide-${idx}`, src: s.src, alt: s.alt })));
    setPillars(next.pillars);
    setSections(next.sections);
  }, [buildBaseline]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setHeroHeading(baseline.heroHeading);
    setHeroSubheading(baseline.heroSubheading);
    setTagline(baseline.tagline);
    setHeroSlides(baseline.slides.map((s, idx) => ({ id: `slide-${idx}`, src: s.src, alt: s.alt })));
    setPillars(baseline.pillars);
    setSections(baseline.sections);
    toast("Unsaved Home Page changes discarded", "info");
  };

  // Slide helpers
  const moveSlide = (index: number, dir: "up" | "down") => {
    const target = dir === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= heroSlides.length) return;
    setHeroSlides((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const addSlide = () => {
    const id = `slide-${Date.now()}`;
    setHeroSlides((prev) => [
      ...prev,
      { id, src: "/images/hero-lab.jpg", alt: "Laboratory facility highlight" },
    ]);
    setExpandedSlideId(id);
  };

  const removeSlide = (index: number) => {
    if (heroSlides.length <= 1) {
      toast("Keep at least one background photo for the hero banner", "error");
      return;
    }
    setHeroSlides((prev) => prev.filter((_, i) => i !== index));
  };

  // Pillar helpers
  const updatePillar = (idx: number, patch: Partial<LandingPillarItem>) => {
    setPillars((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const movePillar = (idx: number, dir: "up" | "down") => {
    const target = dir === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= pillars.items.length) return;
    setPillars((prev) => {
      const next = [...prev.items];
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        items: next.map((item, i) => ({ ...item, order: i + 1 })),
      };
    });
  };

  const addPillar = () => {
    const id = `pillar-${Date.now()}`;
    setPillars((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          badge: "Research Pillar",
          icon: "microscope",
          title: "New Research Pillar",
          description: "Describe this core area of laboratory work.",
          image: "/images/hero-lab.jpg",
          imageAlt: "Research laboratory photo",
          link: "/research",
          order: prev.items.length + 1,
        },
      ],
    }));
    setExpandedPillarId(id);
  };

  const removePillar = (idx: number) => {
    setPillars((prev) => ({
      ...prev,
      items: prev.items
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, order: i + 1 })),
    }));
  };

  // Gallery preview helpers
  const updateGalleryCard = (idx: number, patch: Partial<HomepageGalleryPreviewItem>) => {
    setSections((prev) => ({
      ...prev,
      galleryCards: prev.galleryCards.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const moveGalleryCard = (idx: number, dir: "up" | "down") => {
    const target = dir === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= sections.galleryCards.length) return;
    setSections((prev) => {
      const next = [...prev.galleryCards];
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        galleryCards: next.map((c, i) => ({ ...c, order: i + 1 })),
      };
    });
  };

  const addGalleryCard = () => {
    const id = `preview-${Date.now()}`;
    setSections((prev) => ({
      ...prev,
      galleryCards: [
        ...prev.galleryCards,
        {
          id,
          title: "New Facility Photo",
          tag: "Laboratory",
          photo: "/images/hero-lab.jpg",
          alt: "Laboratory facility photograph",
          order: prev.galleryCards.length + 1,
        },
      ],
    }));
    setExpandedGalleryId(id);
  };

  const removeGalleryCard = (idx: number) => {
    setSections((prev) => ({
      ...prev,
      galleryCards: prev.galleryCards
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, order: i + 1 })),
    }));
  };

  const handleSaveAll = async () => {
    if (heroDirty) {
      if (heroHeading.trim().length < 5) {
        toast("Hero headline must be at least 5 characters", "error");
        return;
      }
      if (heroSubheading.trim().length < 10) {
        toast("Hero description must be at least 10 characters", "error");
        return;
      }
      if (tagline.trim().length < 2) {
        toast("Hero badge / tagline must be at least 2 characters", "error");
        return;
      }
      if (currentSlidesClean.some((s) => !s.src)) {
        toast("Every hero slideshow item needs a photo", "error");
        return;
      }
    }

    if (pillarsDirty && pillars.items.some((p) => !p.title.trim())) {
      toast("Every research pillar needs a title", "error");
      return;
    }

    if (sectionsDirty && sections.galleryCards.some((g) => !g.title.trim() || !g.photo.trim())) {
      toast("Every gallery photo card needs a title and image", "error");
      return;
    }

    setIsSaving(true);
    try {
      const tasks: Promise<unknown>[] = [];

      if (heroDirty && canEditSettings) {
        tasks.push(
          patchSiteSettings({
            heroHeading: heroHeading.trim(),
            heroSubheading: heroSubheading.trim(),
            tagline: tagline.trim(),
            bannerImages: currentSlidesClean,
          })
        );
      }

      if (pillarsDirty) {
        tasks.push(
          updateContentBlock({
            key: "landing.pillars",
            title: "Landing Page Pillars & Motto Section",
            content: pillars,
          })
        );
      }

      if (sectionsDirty) {
        tasks.push(
          updateContentBlock({
            key: "landing.sections",
            title: "Homepage Section Headings & Photo Gallery",
            content: sections,
          })
        );
      }

      await Promise.all(tasks);

      const trimmedHeading = heroHeading.trim();
      const trimmedSubheading = heroSubheading.trim();
      const trimmedTagline = tagline.trim();
      const savedBaseline: HomeBaseline = {
        heroHeading: trimmedHeading,
        heroSubheading: trimmedSubheading,
        tagline: trimmedTagline,
        slides: currentSlidesClean,
        pillars,
        sections,
      };
      setHeroHeading(trimmedHeading);
      setHeroSubheading(trimmedSubheading);
      setTagline(trimmedTagline);
      setHeroSlides((prev) =>
        prev.map((s, idx) => ({
          ...s,
          src: currentSlidesClean[idx]?.src ?? s.src.trim(),
          alt: currentSlidesClean[idx]?.alt ?? s.alt.trim(),
        }))
      );
      setBaseline(savedBaseline);
      toast("Home Page changes saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Failed to save Home Page changes", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Hero Banner & Background Photos */}
      <SectionBlock
        title="Hero Banner & Background Photos"
        description="The main welcome banner visitors see first when they open the website."
        badge="Top of Home Page"
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
      >
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-1.5">
            <FieldLabel hint="The large main title in the center of the hero banner.">
              Main Headline
            </FieldLabel>
            <Input
              disabled={!canEditSettings}
              value={heroHeading}
              onChange={(e) => setHeroHeading(e.target.value)}
              placeholder="Pioneering Sustainable Biotechnology & Bioprocess Engineering"
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel hint="Short 1–2 sentence overview displayed just below the headline.">
              Welcome Summary
            </FieldLabel>
            <Textarea
              disabled={!canEditSettings}
              rows={3}
              value={heroSubheading}
              onChange={(e) => setHeroSubheading(e.target.value)}
              placeholder="Isolating natural bioresources, engineering microbial pathways..."
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel hint="Short lab motto shown alongside your laboratory name.">
              Lab Motto / Tagline
            </FieldLabel>
            <Input
              disabled={!canEditSettings}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="From bioresource to bioproduct"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Background Slideshow ({heroSlides.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Photos fade smoothly behind the welcome headline. Click any slide to change its photo.
              </p>
            </div>
            {canEditSettings && (
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmResetSlides(true)}
                  className="min-h-[36px] gap-1.5 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={addSlide}
                  className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Photo</span>
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {heroSlides.map((slide, idx) => (
              <CollapsibleItemCard
                key={slide.id}
                index={idx}
                title={slide.alt || `Hero Photo ${idx + 1}`}
                subtitle={slide.src}
                thumbnailUrl={slide.src}
                badge={idx === 0 ? "First Photo" : undefined}
                isExpanded={expandedSlideId === slide.id}
                onToggle={() =>
                  setExpandedSlideId((cur) => (cur === slide.id ? null : slide.id))
                }
                onMoveUp={() => moveSlide(idx, "up")}
                onMoveDown={() => moveSlide(idx, "down")}
                onDelete={() => removeSlide(idx)}
                canMoveUp={idx > 0}
                canMoveDown={idx < heroSlides.length - 1}
                readOnly={!canEditSettings}
              >
                <MediaPicker
                  label="Choose or Upload Background Photo"
                  value={slide.src}
                  onChange={(url) =>
                    setHeroSlides((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, src: url } : s))
                    )
                  }
                  folder="banners"
                />
                <AdvancedToggle label="Show photo description (for screen readers & SEO)">
                  <FieldLabel hint="Briefly describes what is shown in the photo.">
                    Photo Description (Alt Text)
                  </FieldLabel>
                  <Input
                    disabled={!canEditSettings}
                    value={slide.alt}
                    onChange={(e) =>
                      setHeroSlides((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, alt: e.target.value } : s))
                      )
                    }
                    placeholder="e.g. Cleanroom pilot fermentation facility"
                  />
                </AdvancedToggle>
              </CollapsibleItemCard>
            ))}
          </div>
        </div>
      </SectionBlock>

      {/* 2. Core Research Pillars */}
      <SectionBlock
        title="Core Research Pillars"
        description="The feature cards right below the hero banner introducing your lab's mission and pillars."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmResetPillars(true)}
              className="min-h-[36px] gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={addPillar}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Pillar</span>
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <FieldLabel>Section Title</FieldLabel>
            <Input
              value={pillars.sectionTitle}
              onChange={(e) => setPillars((p) => ({ ...p, sectionTitle: e.target.value }))}
              placeholder="From Bioresource to Bioproduct"
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Button Label</FieldLabel>
            <Input
              value={pillars.actionText || ""}
              onChange={(e) => setPillars((p) => ({ ...p, actionText: e.target.value }))}
              placeholder="Explore history & vision"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <FieldLabel>Section Introduction</FieldLabel>
          <Textarea
            rows={2}
            value={pillars.sectionSubtitle}
            onChange={(e) => setPillars((p) => ({ ...p, sectionSubtitle: e.target.value }))}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PageDestinationSelect
            label="Button Destination"
            value={pillars.actionLink || "/about"}
            onChange={(next) => setPillars((p) => ({ ...p, actionLink: next }))}
          />
          <div className="space-y-1.5">
            <FieldLabel hint="Small label shown above the section title.">
              Section Eyebrow Label
            </FieldLabel>
            <Input
              value={pillars.sectionBadge || ""}
              onChange={(e) => setPillars((p) => ({ ...p, sectionBadge: e.target.value }))}
              placeholder="Core Research Pillars"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border)] space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Pillar Cards ({pillars.items.length})
          </h3>
          {pillars.items.map((item, idx) => (
            <CollapsibleItemCard
              key={item.id}
              index={idx}
              title={item.title}
              subtitle={item.description}
              iconKey={item.icon}
              badge={item.badge}
              isExpanded={expandedPillarId === item.id}
              onToggle={() =>
                setExpandedPillarId((cur) => (cur === item.id ? null : item.id))
              }
              onMoveUp={() => movePillar(idx, "up")}
              onMoveDown={() => movePillar(idx, "down")}
              onDelete={() => removePillar(idx)}
              canMoveUp={idx > 0}
              canMoveDown={idx < pillars.items.length - 1}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <FieldLabel>Pillar Title</FieldLabel>
                  <Input
                    value={item.title}
                    onChange={(e) => updatePillar(idx, { title: e.target.value })}
                  />
                </div>
                <PageDestinationSelect
                  label="Card Click Destination"
                  value={item.link || "/research"}
                  onChange={(next) => updatePillar(idx, { link: next })}
                />
              </div>

              <div className="space-y-1.5">
                <FieldLabel>Short Description</FieldLabel>
                <Textarea
                  rows={2}
                  value={item.description}
                  onChange={(e) => updatePillar(idx, { description: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <FieldLabel>Card Icon</FieldLabel>
                <VisualIconPicker
                  value={item.icon || "compass"}
                  onChange={(next) => updatePillar(idx, { icon: next })}
                  options={PILLAR_ICON_OPTIONS}
                />
              </div>

              <MediaPicker
                label="Card Photo"
                value={item.image || ""}
                onChange={(url) => updatePillar(idx, { image: url })}
                folder="pillars"
              />

              <AdvancedToggle>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <FieldLabel>Small Eyebrow Badge</FieldLabel>
                    <Input
                      value={item.badge}
                      onChange={(e) => updatePillar(idx, { badge: e.target.value })}
                      placeholder="Core Motto"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <FieldLabel>Photo Description (Alt Text)</FieldLabel>
                    <Input
                      value={item.imageAlt || ""}
                      onChange={(e) => updatePillar(idx, { imageAlt: e.target.value })}
                      placeholder="Brief description of the photo"
                    />
                  </div>
                </div>
              </AdvancedToggle>
            </CollapsibleItemCard>
          ))}
        </div>
      </SectionBlock>

      {/* 3. Section Headings & Facility Photo Gallery */}
      <SectionBlock
        title="Section Headings & Facility Photo Gallery"
        description="Headings for the Research Disciplines, Flagship Projects, and Facility Photo Gallery sections on the Home Page."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Disciplines Heading */}
          <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]/30 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              1. Research Disciplines Section
            </h3>
            <div className="space-y-1.5">
              <FieldLabel>Section Title</FieldLabel>
              <Input
                value={sections.disciplinesTitle}
                onChange={(e) =>
                  setSections((s) => ({ ...s, disciplinesTitle: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>Intro Sentence</FieldLabel>
              <Textarea
                rows={2}
                value={sections.disciplinesSubtitle}
                onChange={(e) =>
                  setSections((s) => ({ ...s, disciplinesSubtitle: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <FieldLabel>Link Label</FieldLabel>
                <Input
                  value={sections.disciplinesLinkText}
                  onChange={(e) =>
                    setSections((s) => ({ ...s, disciplinesLinkText: e.target.value }))
                  }
                />
              </div>
              <PageDestinationSelect
                label="Link Destination"
                value={sections.disciplinesLinkHref}
                onChange={(next) =>
                  setSections((s) => ({ ...s, disciplinesLinkHref: next }))
                }
              />
            </div>
          </div>

          {/* Projects Heading */}
          <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]/30 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              2. Flagship Projects Section
            </h3>
            <div className="space-y-1.5">
              <FieldLabel>Section Title</FieldLabel>
              <Input
                value={sections.projectsTitle}
                onChange={(e) =>
                  setSections((s) => ({ ...s, projectsTitle: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>Intro Sentence</FieldLabel>
              <Textarea
                rows={2}
                value={sections.projectsSubtitle}
                onChange={(e) =>
                  setSections((s) => ({ ...s, projectsSubtitle: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <FieldLabel>Link Label</FieldLabel>
                <Input
                  value={sections.projectsLinkText}
                  onChange={(e) =>
                    setSections((s) => ({ ...s, projectsLinkText: e.target.value }))
                  }
                />
              </div>
              <PageDestinationSelect
                label="Link Destination"
                value={sections.projectsLinkHref}
                onChange={(next) =>
                  setSections((s) => ({ ...s, projectsLinkHref: next }))
                }
              />
            </div>
          </div>
        </div>

        {/* Gallery Showcase */}
        <div className="pt-3 border-t border-[var(--border)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                3. Facility Photo Gallery ({sections.galleryCards.length} photos)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Preview photos shown near the bottom of the Home Page.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={addGalleryCard}
              className="min-h-[36px] gap-1.5 text-xs bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Gallery Photo</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FieldLabel>Gallery Section Title</FieldLabel>
              <Input
                value={sections.galleryTitle}
                onChange={(e) => setSections((s) => ({ ...s, galleryTitle: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>View All Link Label</FieldLabel>
              <Input
                value={sections.galleryLinkText}
                onChange={(e) =>
                  setSections((s) => ({ ...s, galleryLinkText: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FieldLabel>Gallery Intro Sentence</FieldLabel>
              <Textarea
                rows={2}
                value={sections.gallerySubtitle}
                onChange={(e) =>
                  setSections((s) => ({ ...s, gallerySubtitle: e.target.value }))
                }
              />
            </div>
            <PageDestinationSelect
              label="View All Destination"
              value={sections.galleryLinkHref}
              onChange={(next) => setSections((s) => ({ ...s, galleryLinkHref: next }))}
            />
          </div>

          <div className="space-y-2.5">
            {sections.galleryCards.map((card, idx) => (
              <CollapsibleItemCard
                key={card.id}
                index={idx}
                title={card.title}
                subtitle={card.tag}
                thumbnailUrl={card.photo}
                badge={card.tag}
                isExpanded={expandedGalleryId === card.id}
                onToggle={() =>
                  setExpandedGalleryId((cur) => (cur === card.id ? null : card.id))
                }
                onMoveUp={() => moveGalleryCard(idx, "up")}
                onMoveDown={() => moveGalleryCard(idx, "down")}
                onDelete={() => removeGalleryCard(idx)}
                canMoveUp={idx > 0}
                canMoveDown={idx < sections.galleryCards.length - 1}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <FieldLabel>Photo Title</FieldLabel>
                    <Input
                      value={card.title}
                      onChange={(e) => updateGalleryCard(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <FieldLabel>Category Tag</FieldLabel>
                    <Input
                      value={card.tag}
                      onChange={(e) => updateGalleryCard(idx, { tag: e.target.value })}
                      placeholder="e.g. Pilot Facility"
                    />
                  </div>
                </div>
                <MediaPicker
                  label="Choose or Upload Facility Photo"
                  value={card.photo}
                  onChange={(url) => updateGalleryCard(idx, { photo: url })}
                  folder="gallery"
                />
                <AdvancedToggle>
                  <FieldLabel>Photo Description (Alt Text)</FieldLabel>
                  <Input
                    value={card.alt}
                    onChange={(e) => updateGalleryCard(idx, { alt: e.target.value })}
                    placeholder="Describe what is shown in this photo"
                  />
                </AdvancedToggle>
              </CollapsibleItemCard>
            ))}
          </div>
        </div>
      </SectionBlock>

      <StickySaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSaveAll}
        onDiscard={handleDiscard}
        saveLabel="Save Home Page"
      />

      <ConfirmActionDialog
        open={confirmResetSlides}
        onOpenChange={setConfirmResetSlides}
        title="Restore default hero photos?"
        description="This replaces your current hero slideshow list with the 5 original laboratory photos. You can still discard before saving."
        confirmLabel="Restore Defaults"
        variant="default"
        onConfirm={() => setHeroSlides(DEFAULT_HERO_SLIDES)}
      />

      <ConfirmActionDialog
        open={confirmResetPillars}
        onOpenChange={setConfirmResetPillars}
        title="Restore default research pillars?"
        description="This replaces the pillar cards and heading with the original defaults. You can still discard before saving."
        confirmLabel="Restore Defaults"
        variant="default"
        onConfirm={() => setPillars(DEFAULT_LANDING_PILLARS)}
      />
    </div>
  );
}
