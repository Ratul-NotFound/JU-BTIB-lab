"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { MediaPicker } from "@/components/admin/media-picker";
import { patchSiteSettings } from "@/server/actions/settings";
import { canEditSiteSettings, type SiteSettingsRecord } from "./types";
import { FieldLabel, SectionBlock, StickySaveBar } from "./primitives";
import { Image as ImageIcon, X } from "lucide-react";

interface BrandingBaseline {
  labLogoUrl: string;
  labLogoWhiteUrl: string;
  universityLogoUrl: string;
  universityLogoWhiteUrl: string;
  heritageCampusImage: string;
}

export function BrandingMediaTab({
  settings,
  userRole,
  onDirtyChange,
}: {
  settings: SiteSettingsRecord | null;
  userRole: Role;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const canEditSettings = canEditSiteSettings(userRole);

  const buildBaseline = React.useCallback((): BrandingBaseline => {
    return {
      labLogoUrl: settings?.labLogoUrl || "",
      labLogoWhiteUrl: settings?.labLogoWhiteUrl || "",
      universityLogoUrl: settings?.universityLogoUrl || "",
      universityLogoWhiteUrl: settings?.universityLogoWhiteUrl || "",
      heritageCampusImage: settings?.heritageCampusImage || "",
    };
  }, [settings]);

  const [baseline, setBaseline] = React.useState<BrandingBaseline>(buildBaseline);
  const [labLogoUrl, setLabLogoUrl] = React.useState(baseline.labLogoUrl);
  const [labLogoWhiteUrl, setLabLogoWhiteUrl] = React.useState(baseline.labLogoWhiteUrl);
  const [universityLogoUrl, setUniversityLogoUrl] = React.useState(
    baseline.universityLogoUrl
  );
  const [universityLogoWhiteUrl, setUniversityLogoWhiteUrl] = React.useState(
    baseline.universityLogoWhiteUrl
  );
  const [heritageCampusImage, setHeritageCampusImage] = React.useState(
    baseline.heritageCampusImage
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const isDirty = React.useMemo(() => {
    if (!canEditSettings) return false;
    return (
      labLogoUrl !== baseline.labLogoUrl ||
      labLogoWhiteUrl !== baseline.labLogoWhiteUrl ||
      universityLogoUrl !== baseline.universityLogoUrl ||
      universityLogoWhiteUrl !== baseline.universityLogoWhiteUrl ||
      heritageCampusImage !== baseline.heritageCampusImage
    );
  }, [
    canEditSettings,
    labLogoUrl,
    labLogoWhiteUrl,
    universityLogoUrl,
    universityLogoWhiteUrl,
    heritageCampusImage,
    baseline,
  ]);

  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = buildBaseline();
    setBaseline(next);
    setLabLogoUrl(next.labLogoUrl);
    setLabLogoWhiteUrl(next.labLogoWhiteUrl);
    setUniversityLogoUrl(next.universityLogoUrl);
    setUniversityLogoWhiteUrl(next.universityLogoWhiteUrl);
    setHeritageCampusImage(next.heritageCampusImage);
  }, [buildBaseline]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setLabLogoUrl(baseline.labLogoUrl);
    setLabLogoWhiteUrl(baseline.labLogoWhiteUrl);
    setUniversityLogoUrl(baseline.universityLogoUrl);
    setUniversityLogoWhiteUrl(baseline.universityLogoWhiteUrl);
    setHeritageCampusImage(baseline.heritageCampusImage);
    toast("Unsaved branding changes discarded", "info");
  };

  const handleSave = async () => {
    if (!canEditSettings) return;
    setIsSaving(true);
    try {
      await patchSiteSettings({
        labLogoUrl: labLogoUrl.trim() || null,
        labLogoWhiteUrl: labLogoWhiteUrl.trim() || null,
        universityLogoUrl: universityLogoUrl.trim() || null,
        universityLogoWhiteUrl: universityLogoWhiteUrl.trim() || null,
        heritageCampusImage: heritageCampusImage.trim() || null,
      });

      const nextBaseline: BrandingBaseline = {
        labLogoUrl: labLogoUrl.trim(),
        labLogoWhiteUrl: labLogoWhiteUrl.trim(),
        universityLogoUrl: universityLogoUrl.trim(),
        universityLogoWhiteUrl: universityLogoWhiteUrl.trim(),
        heritageCampusImage: heritageCampusImage.trim(),
      };
      setLabLogoUrl(nextBaseline.labLogoUrl);
      setLabLogoWhiteUrl(nextBaseline.labLogoWhiteUrl);
      setUniversityLogoUrl(nextBaseline.universityLogoUrl);
      setUniversityLogoWhiteUrl(nextBaseline.universityLogoWhiteUrl);
      setHeritageCampusImage(nextBaseline.heritageCampusImage);
      setBaseline(nextBaseline);
      toast("Logos & campus photo saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : "Failed to save branding settings",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionBlock
        title="Official Brand Logos"
        description="Logos displayed in the website navigation bar, hero banner, and footer."
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* BTIB Lab Logo */}
          <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]/30 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                BTIB Laboratory Logo
              </h3>
              {canEditSettings && (labLogoUrl || labLogoWhiteUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLabLogoUrl("");
                    setLabLogoWhiteUrl("");
                  }}
                  className="h-7 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10"
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  <span>Clear</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-md border border-[var(--border)] bg-white flex flex-col items-center justify-center min-h-[76px]">
                {labLogoUrl ? (
                  <div className="relative h-10 w-full">
                    <Image
                      src={labLogoUrl}
                      alt="BTIB Logo Light Background"
                      fill
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Light Background</span>
                )}
              </div>
              <div className="p-3 rounded-md border border-slate-700 bg-slate-900 flex flex-col items-center justify-center min-h-[76px]">
                {labLogoWhiteUrl ? (
                  <div className="relative h-10 w-full">
                    <Image
                      src={labLogoWhiteUrl}
                      alt="BTIB Logo Dark Background"
                      fill
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Dark Background</span>
                )}
              </div>
            </div>

            {canEditSettings && (
              <div className="space-y-3">
                <MediaPicker
                  label="Logo for Light Backgrounds"
                  value={labLogoUrl}
                  onChange={setLabLogoUrl}
                  folder="branding"
                />
                <MediaPicker
                  label="White Logo for Dark / Hero Backgrounds"
                  value={labLogoWhiteUrl}
                  onChange={setLabLogoWhiteUrl}
                  folder="branding"
                />
              </div>
            )}
          </div>

          {/* University Logo */}
          <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)]/30 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Jahangirnagar University Logo
              </h3>
              {canEditSettings && (universityLogoUrl || universityLogoWhiteUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setUniversityLogoUrl("");
                    setUniversityLogoWhiteUrl("");
                  }}
                  className="h-7 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10"
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  <span>Clear</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-md border border-[var(--border)] bg-white flex flex-col items-center justify-center min-h-[76px]">
                {universityLogoUrl ? (
                  <div className="relative h-10 w-full">
                    <Image
                      src={universityLogoUrl}
                      alt="University Logo Light Background"
                      fill
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Light Background</span>
                )}
              </div>
              <div className="p-3 rounded-md border border-slate-700 bg-slate-900 flex flex-col items-center justify-center min-h-[76px]">
                {universityLogoWhiteUrl ? (
                  <div className="relative h-10 w-full">
                    <Image
                      src={universityLogoWhiteUrl}
                      alt="University Logo Dark Background"
                      fill
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Dark Background</span>
                )}
              </div>
            </div>

            {canEditSettings && (
              <div className="space-y-3">
                <MediaPicker
                  label="Logo for Light Backgrounds"
                  value={universityLogoUrl}
                  onChange={setUniversityLogoUrl}
                  folder="branding"
                />
                <MediaPicker
                  label="White Logo for Dark / Hero Backgrounds"
                  value={universityLogoWhiteUrl}
                  onChange={setUniversityLogoWhiteUrl}
                  folder="branding"
                />
              </div>
            )}
          </div>
        </div>
      </SectionBlock>

      <SectionBlock
        title="Campus Heritage Photo"
        description="Shown on the Contact page beside your laboratory address."
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
        action={
          canEditSettings && heritageCampusImage ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setHeritageCampusImage("")}
              className="text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              <span>Remove Photo</span>
            </Button>
          ) : undefined
        }
      >
        {heritageCampusImage ? (
          <div className="relative aspect-[21/9] max-h-60 w-full rounded-md overflow-hidden border border-[var(--border)] bg-black/15">
            <Image
              src={heritageCampusImage}
              alt="Jahangirnagar University Campus"
              fill
              className="object-cover"
            />
          </div>
        ) : (
          <div className="p-8 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/30 flex flex-col items-center justify-center text-center text-xs text-[var(--text-muted)]">
            <ImageIcon className="w-8 h-8 mb-2 opacity-40" />
            <span>Using default campus lake photograph.</span>
          </div>
        )}

        {canEditSettings && (
          <div className="space-y-1.5">
            <FieldLabel>Choose or Upload Campus Photo</FieldLabel>
            <MediaPicker
              label="Campus Photo"
              value={heritageCampusImage}
              onChange={setHeritageCampusImage}
              folder="campus"
            />
          </div>
        )}
      </SectionBlock>

      <StickySaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSave}
        onDiscard={handleDiscard}
        saveLabel="Save Logos & Photo"
      />
    </div>
  );
}
