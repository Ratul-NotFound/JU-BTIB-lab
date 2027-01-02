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
  type FacultyLeadershipContentData,
  DEFAULT_FACULTY_LEADERSHIP,
} from "@/types/settings-sections";
import {
  AdvancedToggle,
  FieldLabel,
  SectionBlock,
  StickySaveBar,
} from "@/components/admin/settings/primitives";
import { Image as ImageIcon, Plus, X } from "lucide-react";

function normalizeLeadership(
  data?: FacultyLeadershipContentData | null
): FacultyLeadershipContentData {
  const source = data || DEFAULT_FACULTY_LEADERSHIP;
  return {
    name: source.name || DEFAULT_FACULTY_LEADERSHIP.name,
    title: source.title || DEFAULT_FACULTY_LEADERSHIP.title,
    email: source.email || DEFAULT_FACULTY_LEADERSHIP.email,
    photoUrl: source.photoUrl || DEFAULT_FACULTY_LEADERSHIP.photoUrl || "",
    department: source.department || DEFAULT_FACULTY_LEADERSHIP.department,
    institution: source.institution || DEFAULT_FACULTY_LEADERSHIP.institution,
    address: source.address || DEFAULT_FACULTY_LEADERSHIP.address,
    kicker: source.kicker || DEFAULT_FACULTY_LEADERSHIP.kicker,
    subKicker: source.subKicker || DEFAULT_FACULTY_LEADERSHIP.subKicker,
    heading: source.heading || DEFAULT_FACULTY_LEADERSHIP.heading,
    philosophy: source.philosophy || DEFAULT_FACULTY_LEADERSHIP.philosophy,
    quote: source.quote || DEFAULT_FACULTY_LEADERSHIP.quote,
    quoteAuthor: source.quoteAuthor || DEFAULT_FACULTY_LEADERSHIP.quoteAuthor || "",
    supervisoryFields: Array.isArray(source.supervisoryFields)
      ? source.supervisoryFields
      : DEFAULT_FACULTY_LEADERSHIP.supervisoryFields,
  };
}

export function LeadershipEditor({
  initialLeadership,
  onDirtyChange,
}: {
  initialLeadership?: FacultyLeadershipContentData | null;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [baseline, setBaseline] = React.useState<FacultyLeadershipContentData>(() =>
    normalizeLeadership(initialLeadership)
  );
  const [form, setForm] = React.useState<FacultyLeadershipContentData>(baseline);
  const [newFocusTopic, setNewFocusTopic] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const isDirty = React.useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );
  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;

  React.useEffect(() => {
    if (isDirtyRef.current) return;
    const next = normalizeLeadership(initialLeadership);
    setBaseline(next);
    setForm(next);
  }, [initialLeadership]);

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleDiscard = () => {
    setForm(baseline);
    setNewFocusTopic("");
    toast("Unsaved Leadership changes discarded", "info");
  };

  const addFocusTopic = () => {
    const trimmed = newFocusTopic.trim();
    if (!trimmed) return;
    if (form.supervisoryFields.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      setNewFocusTopic("");
      return;
    }
    setForm((prev) => ({
      ...prev,
      supervisoryFields: [...prev.supervisoryFields, trimmed],
    }));
    setNewFocusTopic("");
  };

  const removeFocusTopic = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      supervisoryFields: prev.supervisoryFields.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveAll = async () => {
    if (!form.name.trim() || !form.title.trim() || !form.email.trim()) {
      toast("Principal Investigator name, title, and email are required", "error");
      return;
    }
    if (!form.heading.trim() || !form.philosophy.trim()) {
      toast("Section heading and research philosophy statement are required", "error");
      return;
    }

    setIsSaving(true);
    try {
      await updateContentBlock({
        key: "landing.leadership",
        title: "Principal Investigator Leadership & Academic Direction",
        content: form,
      });
      setBaseline(form);
      toast("Leadership Spotlight saved", "success");
      router.refresh();
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : "Failed to save Leadership Spotlight",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Principal Investigator Profile & Portrait */}
      <SectionBlock
        title="Principal Investigator Profile & Portrait"
        description="Featured faculty leader details displayed on the Home Page and About Page."
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <FieldLabel>Full Name</FieldLabel>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Prof. Mohammad Shahedur Rahman"
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Title / Designation</FieldLabel>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Principal Investigator & Professor"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <FieldLabel>Direct Email</FieldLabel>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Office / Lab Location</FieldLabel>
                <Input
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <FieldLabel>Department</FieldLabel>
                <Input
                  value={form.department}
                  onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>University</FieldLabel>
                <Input
                  value={form.institution}
                  onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <FieldLabel>Portrait Photograph</FieldLabel>
            {form.photoUrl ? (
              <div className="space-y-2">
                <div className="relative aspect-[3/4] max-w-[240px] mx-auto lg:max-w-none w-full rounded-md overflow-hidden border border-[var(--border)] bg-black/15">
                  <Image
                    src={form.photoUrl}
                    alt={form.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setForm((f) => ({ ...f, photoUrl: "" }))}
                  className="text-xs text-red-500 hover:text-red-600 w-full"
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  <span>Remove Portrait</span>
                </Button>
              </div>
            ) : (
              <div className="p-6 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/30 flex flex-col items-center justify-center min-h-[160px] text-xs text-[var(--text-muted)]">
                <ImageIcon className="w-8 h-8 mb-2 opacity-40" />
                <span>No portrait chosen</span>
              </div>
            )}
            <MediaPicker
              label="Choose or Upload Portrait"
              value={form.photoUrl || ""}
              onChange={(url) => setForm((f) => ({ ...f, photoUrl: url }))}
              folder="team"
            />
          </div>
        </div>
      </SectionBlock>

      {/* 2. Research Philosophy & Focus Areas */}
      <SectionBlock
        title="Academic Philosophy & Focus Areas"
        description="Vision statement, quote callout, and student supervision topics."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabel>Section Heading</FieldLabel>
            <Input
              value={form.heading}
              onChange={(e) => setForm((f) => ({ ...f, heading: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel>Research Philosophy &amp; Mentorship Statement</FieldLabel>
            <Textarea
              rows={4}
              value={form.philosophy}
              onChange={(e) => setForm((f) => ({ ...f, philosophy: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 space-y-1.5">
              <FieldLabel>Featured Quote</FieldLabel>
              <Textarea
                rows={2}
                value={form.quote}
                onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))}
              />
            </div>
            <div className="md:col-span-4 space-y-1.5">
              <FieldLabel>Quote Author</FieldLabel>
              <Input
                value={form.quoteAuthor || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, quoteAuthor: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border)]">
            <FieldLabel hint="Topics shown as tags for prospective B.Sc., M.Sc., and Ph.D. students.">
              Student Supervision &amp; Research Focus Tags
            </FieldLabel>
            <div className="flex flex-wrap gap-2">
              {form.supervisoryFields.map((topic, idx) => (
                <span
                  key={`${topic}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] border border-[var(--brand-primary)]/20"
                >
                  <span>{topic}</span>
                  <button
                    type="button"
                    onClick={() => removeFocusTopic(idx)}
                    aria-label={`Remove ${topic}`}
                    className="rounded-full p-0.5 hover:bg-[var(--brand-primary)]/20 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2 max-w-md pt-1">
              <Input
                value={newFocusTopic}
                onChange={(e) => setNewFocusTopic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addFocusTopic();
                  }
                }}
                placeholder="Add a research topic (e.g. Enzymology)"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addFocusTopic}
                className="min-h-[40px] gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </Button>
            </div>
          </div>

          <AdvancedToggle label="Show optional eyebrow labels">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <FieldLabel>Section Eyebrow Label</FieldLabel>
                <Input
                  value={form.kicker}
                  onChange={(e) => setForm((f) => ({ ...f, kicker: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Secondary Badge</FieldLabel>
                <Input
                  value={form.subKicker}
                  onChange={(e) => setForm((f) => ({ ...f, subKicker: e.target.value }))}
                />
              </div>
            </div>
          </AdvancedToggle>
        </div>
      </SectionBlock>

      <StickySaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSaveAll}
        onDiscard={handleDiscard}
        saveLabel="Save Leadership Spotlight"
      />
    </div>
  );
}
