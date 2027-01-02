"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { SITE_PAGE_DESTINATIONS } from "./types";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Atom,
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  Cpu,
  Dna,
  FlaskConical,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  Microscope,
  RotateCcw,
  Save,
  Sparkles,
  Sprout,
  Target,
  Trash2,
  Users,
  Zap,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  compass: Compass,
  target: Target,
  flask: FlaskConical,
  layers: Layers,
  microscope: Microscope,
  dna: Dna,
  sprout: Sprout,
  atom: Atom,
  sparkles: Sparkles,
  award: Award,
  globe: Globe,
  zap: Zap,
  activity: Activity,
  cpu: Cpu,
  book: BookOpen,
  calendar: Calendar,
  users: Users,
};

export interface IconPickerOption {
  value: string;
  label: string;
}

export const PILLAR_ICON_OPTIONS: IconPickerOption[] = [
  { value: "compass", label: "Compass" },
  { value: "target", label: "Mission" },
  { value: "flask", label: "Bioprocess" },
  { value: "layers", label: "Bioeconomy" },
  { value: "microscope", label: "Microscopy" },
  { value: "dna", label: "Genetics" },
  { value: "sprout", label: "Bioresource" },
  { value: "atom", label: "Molecular" },
  { value: "sparkles", label: "Innovation" },
  { value: "award", label: "Excellence" },
  { value: "globe", label: "Impact" },
  { value: "zap", label: "Kinetics" },
  { value: "activity", label: "Biomedicine" },
  { value: "cpu", label: "Automation" },
  { value: "book", label: "Heritage" },
];

export const ABOUT_ICON_OPTIONS: IconPickerOption[] = [
  { value: "calendar", label: "Timeline" },
  { value: "flask", label: "Bioprocess" },
  { value: "award", label: "Achievement" },
  { value: "users", label: "Scholars" },
  { value: "cpu", label: "Automation" },
  { value: "microscope", label: "Analytical" },
  { value: "layers", label: "Materials" },
  { value: "sparkles", label: "Flagship" },
];

export function renderFriendlyIcon(iconKey?: string, className = "w-4 h-4") {
  const IconComp = (iconKey && ICON_MAP[iconKey]) || Sparkles;
  return <IconComp className={className} />;
}

export function FieldLabel({
  children,
  hint,
  htmlFor,
}: {
  children: React.ReactNode;
  hint?: string;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-0.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-[var(--text-primary)]"
      >
        {children}
      </label>
      {hint && <p className="text-[11px] text-[var(--text-muted)] leading-snug">{hint}</p>}
    </div>
  );
}

export function SectionBlock({
  title,
  description,
  badge,
  readOnlyReason,
  action,
  children,
}: {
  title: string;
  description?: string;
  badge?: string;
  readOnlyReason?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xs overflow-hidden">
      <div className="px-4 py-4 sm:px-6 border-b border-[var(--border)] bg-[var(--surface-raised)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {badge && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] border border-[var(--brand-primary)]/20">
                {badge}
              </span>
            )}
            {readOnlyReason && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                <Lock className="w-3 h-3" />
                <span>{readOnlyReason}</span>
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{description}</p>
          )}
        </div>
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
      </div>
      <div className="p-4 sm:p-6 space-y-5">{children}</div>
    </section>
  );
}

export function CollapsibleItemCard({
  index,
  title,
  subtitle,
  thumbnailUrl,
  iconKey,
  badge,
  isExpanded,
  onToggle,
  onMoveUp,
  onMoveDown,
  onDelete,
  canMoveUp,
  canMoveDown,
  readOnly,
  children,
}: {
  index: number;
  title: string;
  subtitle?: string;
  thumbnailUrl?: string;
  iconKey?: string;
  badge?: string;
  isExpanded: boolean;
  onToggle: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  readOnly?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border transition-colors ${
        isExpanded
          ? "border-[var(--brand-primary)]/50 bg-[var(--surface-raised)]/40"
          : "border-[var(--border)] bg-[var(--surface-raised)]/20 hover:border-[var(--brand-primary)]/30"
      }`}
    >
      <div className="flex items-center justify-between gap-2 p-3 sm:px-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px] focus:outline-none"
        >
          <span className="text-[var(--text-muted)] shrink-0">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </span>

          {thumbnailUrl !== undefined ? (
            <div className="relative w-12 h-9 rounded border border-[var(--border)] bg-black/15 overflow-hidden shrink-0 flex items-center justify-center">
              {thumbnailUrl ? (
                <Image
                  src={thumbnailUrl}
                  alt={title || `Item ${index + 1}`}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              ) : (
                <ImageIcon className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </div>
          ) : (
            <div className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
              {iconKey ? (
                renderFriendlyIcon(iconKey, "w-4 h-4")
              ) : (
                <span className="text-xs font-semibold">{index + 1}</span>
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                {title || `Untitled Item ${index + 1}`}
              </span>
              {badge && (
                <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bio-teal)]/10 text-[var(--bio-teal)] border border-[var(--bio-teal)]/20 shrink-0">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </button>

        {!readOnly && (
          <div className="flex items-center gap-1 shrink-0">
            {onMoveUp && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                className="h-9 w-9 p-0"
                title="Move up"
                aria-label="Move item up"
              >
                <ArrowUp className="w-4 h-4" />
              </Button>
            )}
            {onMoveDown && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                className="h-9 w-9 p-0"
                title="Move down"
                aria-label="Move item down"
              >
                <ArrowDown className="w-4 h-4" />
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="h-9 w-9 p-0 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                title="Remove"
                aria-label="Remove item"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="px-3 pb-4 pt-3 sm:px-4 border-t border-[var(--border)] bg-[var(--surface)]/70 space-y-4">
          {children}
        </div>
      )}
    </div>
  );
}

export function StickySaveBar({
  isDirty,
  isSaving,
  onSave,
  onDiscard,
  saveLabel = "Save Changes",
  statusNote = "You have unsaved changes",
}: {
  isDirty: boolean;
  isSaving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saveLabel?: string;
  statusNote?: string;
}) {
  if (!isDirty) return null;

  return (
    <div className="sticky bottom-4 z-30 mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border border-[var(--brand-primary)]/40 bg-[var(--surface)]/95 backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0 animate-pulse" />
          <span>{statusNote}</span>
        </div>

        <div className="flex items-center gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={onDiscard}
            className="min-h-[40px] gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Discard</span>
          </Button>
          <Button
            type="button"
            size="sm"
            isLoading={isSaving}
            onClick={onSave}
            className="min-h-[40px] gap-1.5 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
          >
            <Save className="w-4 h-4" />
            <span>{saveLabel}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function VisualIconPicker({
  value,
  onChange,
  options,
  disabled,
}: {
  value?: string;
  onChange: (next: string) => void;
  options: IconPickerOption[];
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs transition-colors min-h-[40px] ${
              active
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] font-semibold"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--brand-primary)]/40 hover:text-[var(--text-primary)]"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {renderFriendlyIcon(opt.value, "w-4 h-4 shrink-0")}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PageDestinationSelect({
  value,
  onChange,
  label = "Where should this link go?",
  helperText,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  helperText?: string;
  disabled?: boolean;
}) {
  const isPreset = SITE_PAGE_DESTINATIONS.some((d) => d.href === value);
  const [customMode, setCustomMode] = React.useState(!isPreset && value.trim() !== "");

  React.useEffect(() => {
    const matchesPreset = SITE_PAGE_DESTINATIONS.some((d) => d.href === value);
    if (matchesPreset) {
      setCustomMode(false);
    } else if (value.trim() !== "") {
      setCustomMode(true);
    }
  }, [value]);

  return (
    <div className="space-y-2">
      <FieldLabel hint={helperText}>{label}</FieldLabel>
      <select
        disabled={disabled}
        value={customMode ? "__custom__" : value || "/"}
        onChange={(e) => {
          const next = e.target.value;
          if (next === "__custom__") {
            setCustomMode(true);
          } else {
            setCustomMode(false);
            onChange(next);
          }
        }}
        className="w-full min-h-[40px] px-3 rounded-md border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-60"
      >
        {SITE_PAGE_DESTINATIONS.map((dest) => (
          <option key={dest.href} value={dest.href}>
            {dest.label} ({dest.href})
          </option>
        ))}
        <option value="__custom__">Custom link or external URL...</option>
      </select>

      {customMode && (
        <div className="space-y-1">
          <Input
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/projects/my-project or https://example.com"
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            Start with <code className="text-xs">/</code> for a page on this site, or{" "}
            <code className="text-xs">https://</code> for an external website.
          </p>
        </div>
      )}
    </div>
  );
}

export function AdvancedToggle({
  label = "Show optional badge & accessibility settings",
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--brand-primary)] transition-colors py-1"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        <span>{open ? "Hide optional settings" : label}</span>
      </button>
      {open && (
        <div className="mt-2 p-3.5 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-raised)]/40 space-y-3">
          {children}
        </div>
      )}
    </div>
  );
}

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} size="sm">
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="min-h-[40px]"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
            className={`min-h-[40px] ${
              variant === "danger"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            }`}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
