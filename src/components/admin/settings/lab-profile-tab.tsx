"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { patchSiteSettings, updateContentBlock } from "@/server/actions/settings";
import {
  canEditSiteSettings,
  getBlockText,
  type ContentBlockRecord,
  type SiteSettingsRecord,
} from "./types";
import {
  AdvancedToggle,
  FieldLabel,
  SectionBlock,
  StickySaveBar,
} from "./primitives";

const KNOWN_BLOCK_KEYS = new Set([
  "landing.pillars",
  "landing.sections",
  "landing.leadership",
  "innovation.liquid_tree",
  "research.capabilities",
  "about.history",
  "about.mission",
  "about.vision",
  "about.achievements.summary",
  "about.milestones",
  "about.achievements",
  "about.facilities",
  "join.thesis",
]);

interface SocialLinksMap {
  googleScholar: string;
  orcid: string;
  researchGate: string;
  linkedin: string;
  facebook: string;
  youtube: string;
  github: string;
}

interface ProfileBaseline {
  labName: string;
  labShortName: string;
  departmentName: string;
  institutionName: string;
  contactEmail: string;
  address: string;
  joinThesis: string;
  googleVerification: string;
  metaDescription: string;
  socialLinks: SocialLinksMap;
  extraBlocks: Record<string, string>;
}

const SOCIAL_FIELDS: { key: keyof SocialLinksMap; label: string; placeholder: string }[] = [
  { key: "googleScholar", label: "Google Scholar URL", placeholder: "https://scholar.google.com/citations?user=..." },
  { key: "orcid", label: "ORCID URL", placeholder: "https://orcid.org/0000-0000-0000-0000" },
  { key: "researchGate", label: "ResearchGate URL", placeholder: "https://www.researchgate.net/lab/..." },
  { key: "linkedin", label: "LinkedIn URL", placeholder: "https://www.linkedin.com/company/..." },
  { key: "facebook", label: "Facebook Page URL", placeholder: "https://www.facebook.com/..." },
  { key: "youtube", label: "YouTube Channel URL", placeholder: "https://www.youtube.com/@..." },
  { key: "github", label: "GitHub Organization URL", placeholder: "https://github.com/..." },
];

function extractStringRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function LabProfileTab({
  settings,
  blocks,
  userRole,
  onDirtyChange,
}: {
  settings: SiteSettingsRecord | null;
  blocks: ContentBlockRecord[];
  userRole: Role;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const canEditSettings = canEditSiteSettings(userRole);

  const extraBlockDefs = React.useMemo(
    () => blocks.filter((b) => !KNOWN_BLOCK_KEYS.has(b.key)),
    [blocks]
  );

  const buildBaseline = React.useCallback((): ProfileBaseline => {
    const extra: Record<string, string> = {};
    for (const b of extraBlockDefs) {
      extra[b.key] = getBlockText(blocks, b.key);
    }
    const rawSeo = extractStringRecord(settings?.defaultSeo);
    const rawSocial = extractStringRecord(settings?.socialLinks);
    return {
      labName: settings?.labName || "",
      labShortName: settings?.labShortName || "",
      departmentName: settings?.departmentName || "",
      institutionName: settings?.institutionName || "",
      contactEmail: settings?.contactEmail || "",
      address: settings?.address || "",
      joinThesis: getBlockText(blocks, "join.thesis"),
      googleVerification: rawSeo.googleVerification || "",
      metaDescription: rawSeo.metaDescription || "",
      socialLinks: {
        googleScholar: rawSocial.googleScholar || "",
        orcid: rawSocial.orcid || "",
        researchGate: rawSocial.researchGate || "",
        linkedin: rawSocial.linkedin || "",
        facebook: rawSocial.facebook || "",
        youtube: rawSocial.youtube || "",
        github: rawSocial.github || "",
      },
      extraBlocks: extra,
    };
  }, [settings, blocks, extraBlockDefs]);

  const [baseline, setBaseline] = React.useState<ProfileBaseline>(buildBaseline);
  const [labName, setLabName] = React.useState(baseline.labName);
  const [labShortName, setLabShortName] = React.useState(baseline.labShortName);
  const [departmentName, setDepartmentName] = React.useState(baseline.departmentName);
  const [institutionName, setInstitutionName] = React.useState(baseline.institutionName);
  const [contactEmail, setContactEmail] = React.useState(baseline.contactEmail);
  const [address, setAddress] = React.useState(baseline.address);
  const [joinThesis, setJoinThesis] = React.useState(baseline.joinThesis);
  const [googleVerification, setGoogleVerification] = React.useState(
    baseline.googleVerification
  );
  const [metaDescription, setMetaDescription] = React.useState(
    baseline.metaDescription
  );
  const [socialLinks, setSocialLinks] = React.useState<SocialLinksMap>(
    baseline.socialLinks
  );
  const [extraBlocks, setExtraBlocks] = React.useState<Record<string, string>>(
    baseline.extraBlocks
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const identityDirty =
    canEditSettings &&
    (labName !== baseline.labName ||
      labShortName !== baseline.labShortName ||
      departmentName !== baseline.departmentName ||
      institutionName !== baseline.institutionName ||
      contactEmail !== baseline.contactEmail ||
      address !== baseline.address ||
      googleVerification !== baseline.googleVerification ||
      metaDescription !== baseline.metaDescription ||
      JSON.stringify(socialLinks) !== JSON.stringify(baseline.socialLinks));

  const joinDirty = joinThesis !== baseline.joinThesis;
  const extraDirty =
    JSON.stringify(extraBlocks) !== JSON.stringify(baseline.extraBlocks);

  const isDirty = identityDirty || joinDirty || extraDirty;
  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = buildBaseline();
    setBaseline(next);
    setLabName(next.labName);
    setLabShortName(next.labShortName);
    setDepartmentName(next.departmentName);
    setInstitutionName(next.institutionName);
    setContactEmail(next.contactEmail);
    setAddress(next.address);
    setJoinThesis(next.joinThesis);
    setGoogleVerification(next.googleVerification);
    setMetaDescription(next.metaDescription);
    setSocialLinks(next.socialLinks);
    setExtraBlocks(next.extraBlocks);
  }, [buildBaseline]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setLabName(baseline.labName);
    setLabShortName(baseline.labShortName);
    setDepartmentName(baseline.departmentName);
    setInstitutionName(baseline.institutionName);
    setContactEmail(baseline.contactEmail);
    setAddress(baseline.address);
    setJoinThesis(baseline.joinThesis);
    setGoogleVerification(baseline.googleVerification);
    setMetaDescription(baseline.metaDescription);
    setSocialLinks(baseline.socialLinks);
    setExtraBlocks(baseline.extraBlocks);
    toast("Unsaved profile changes discarded", "info");
  };

  const handleSave = async () => {
    if (identityDirty) {
      if (labName.trim().length < 2 || labShortName.trim().length < 2) {
        toast("Lab name and short name are required", "error");
        return;
      }
      if (!contactEmail.includes("@")) {
        toast("Please enter a valid contact email address", "error");
        return;
      }
      if (address.trim().length < 5) {
        toast("Please enter a valid postal address", "error");
        return;
      }
    }

    setIsSaving(true);
    try {
      const tasks: Promise<unknown>[] = [];

      if (identityDirty && canEditSettings) {
        const cleanSocial: Record<string, string> = {};
        for (const [k, v] of Object.entries(socialLinks)) {
          const trimmed = v.trim();
          if (trimmed) cleanSocial[k] = trimmed;
        }
        const cleanSeo: Record<string, string> = {};
        if (googleVerification.trim()) {
          cleanSeo.googleVerification = googleVerification.trim();
        }
        if (metaDescription.trim()) {
          cleanSeo.metaDescription = metaDescription.trim();
        }

        tasks.push(
          patchSiteSettings({
            labName: labName.trim(),
            labShortName: labShortName.trim(),
            departmentName: departmentName.trim(),
            institutionName: institutionName.trim(),
            contactEmail: contactEmail.trim(),
            address: address.trim(),
            defaultSeo: Object.keys(cleanSeo).length > 0 ? cleanSeo : null,
            socialLinks: Object.keys(cleanSocial).length > 0 ? cleanSocial : null,
          })
        );
      }

      if (joinDirty) {
        tasks.push(
          updateContentBlock({
            key: "join.thesis",
            title: "Join the Lab — Thesis & Research Positions",
            content: { text: joinThesis },
          })
        );
      }

      if (extraDirty) {
        for (const def of extraBlockDefs) {
          if (extraBlocks[def.key] !== baseline.extraBlocks[def.key]) {
            tasks.push(
              updateContentBlock({
                key: def.key,
                title: def.title,
                content: { text: extraBlocks[def.key] ?? "" },
              })
            );
          }
        }
      }

      await Promise.all(tasks);

      const trimmedSocial: SocialLinksMap = {
        googleScholar: socialLinks.googleScholar.trim(),
        orcid: socialLinks.orcid.trim(),
        researchGate: socialLinks.researchGate.trim(),
        linkedin: socialLinks.linkedin.trim(),
        facebook: socialLinks.facebook.trim(),
        youtube: socialLinks.youtube.trim(),
        github: socialLinks.github.trim(),
      };
      const nextBaseline: ProfileBaseline = {
        labName: labName.trim(),
        labShortName: labShortName.trim(),
        departmentName: departmentName.trim(),
        institutionName: institutionName.trim(),
        contactEmail: contactEmail.trim(),
        address: address.trim(),
        joinThesis,
        googleVerification: googleVerification.trim(),
        metaDescription: metaDescription.trim(),
        socialLinks: trimmedSocial,
        extraBlocks,
      };
      setLabName(nextBaseline.labName);
      setLabShortName(nextBaseline.labShortName);
      setDepartmentName(nextBaseline.departmentName);
      setInstitutionName(nextBaseline.institutionName);
      setContactEmail(nextBaseline.contactEmail);
      setAddress(nextBaseline.address);
      setGoogleVerification(nextBaseline.googleVerification);
      setMetaDescription(nextBaseline.metaDescription);
      setSocialLinks(nextBaseline.socialLinks);
      setBaseline(nextBaseline);
      toast("Lab profile settings saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : "Failed to save lab profile settings",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionBlock
        title="Lab Identity &amp; Contact"
        description="Official lab name, university department, email, and address shown in the website footer and Contact page."
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabel>Full Laboratory Name</FieldLabel>
            <Input
              disabled={!canEditSettings}
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FieldLabel hint="Displayed in navigation bars and compact headers.">
                Short Name / Acronym
              </FieldLabel>
              <Input
                disabled={!canEditSettings}
                value={labShortName}
                onChange={(e) => setLabShortName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel>Public Contact Email</FieldLabel>
              <Input
                type="email"
                disabled={!canEditSettings}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FieldLabel>Department</FieldLabel>
              <Input
                disabled={!canEditSettings}
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel>University / Institution</FieldLabel>
              <Input
                disabled={!canEditSettings}
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <FieldLabel>Postal Address</FieldLabel>
            <Input
              disabled={!canEditSettings}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>
      </SectionBlock>

      <SectionBlock
        title="Join the Lab Notice"
        description="Information for prospective B.Sc., M.Sc., and Ph.D. students interested in joining the lab."
      >
        <div className="space-y-1.5">
          <FieldLabel>Thesis &amp; Research Positions Notice</FieldLabel>
          <Textarea
            rows={4}
            value={joinThesis}
            onChange={(e) => setJoinThesis(e.target.value)}
            placeholder="BTIB Lab welcomes highly motivated researchers..."
          />
        </div>
      </SectionBlock>

      <SectionBlock
        title="Search Engine &amp; Academic Profiles"
        description="Connect Google Search Console and official academic/social profiles to boost search credibility."
        readOnlyReason={!canEditSettings ? "Super Admin Only (View Only)" : undefined}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabel hint="Short summary shown when your lab appears in Google search results (recommended 140–160 characters).">
              Default Search Description (Meta Description)
            </FieldLabel>
            <Textarea
              rows={2}
              disabled={!canEditSettings}
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              placeholder="Official website of the Bioresources Technology and Industrial Biotechnology Laboratory..."
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel hint="Paste the verification token from Google Search Console (HTML tag method).">
              Google Search Console Verification Code
            </FieldLabel>
            <Input
              disabled={!canEditSettings}
              value={googleVerification}
              onChange={(e) => setGoogleVerification(e.target.value)}
              placeholder="e.g. abc123XYZ..."
            />
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Academic &amp; Social Profile Links
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SOCIAL_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <FieldLabel>{field.label}</FieldLabel>
                  <Input
                    type="url"
                    disabled={!canEditSettings}
                    value={socialLinks[field.key]}
                    onChange={(e) =>
                      setSocialLinks((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </SectionBlock>

      {extraBlockDefs.length > 0 && (
        <SectionBlock
          title="Additional Custom Text Blocks"
          description="Extra text blocks stored in the database."
        >
          <AdvancedToggle label={`Show ${extraBlockDefs.length} custom text block(s)`}>
            <div className="space-y-4">
              {extraBlockDefs.map((b) => (
                <div key={b.key} className="space-y-1.5">
                  <FieldLabel>{b.title}</FieldLabel>
                  <Textarea
                    rows={3}
                    value={extraBlocks[b.key] ?? ""}
                    onChange={(e) =>
                      setExtraBlocks((prev) => ({
                        ...prev,
                        [b.key]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </AdvancedToggle>
        </SectionBlock>
      )}

      <StickySaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSave}
        onDiscard={handleDiscard}
        saveLabel="Save Profile & Contact"
      />
    </div>
  );
}
