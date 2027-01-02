"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck,
  FolderOpen,
  Link as LinkIcon,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";

export interface MediaPickerProps {
  value?: string | null;
  onChange: (url: string) => void;
  label?: string;
  folder?: string;
}

interface LibraryMediaItem {
  id: string;
  url: string;
  alt: string;
  folder: string | null;
  bytes: number;
  format: string;
}

const LAB_PRESETS = [
  { label: "JU Shaheed Minar (Hero)", url: "/images/ju-hero-shaheed-minar.jpg" },
  { label: "Bench-Scale Photobioreactor", url: "/images/pillars/bioresource-to-bioproduct.jpg" },
  { label: "Microbial Bioprospecting", url: "/images/pillars/indigenous-bioprospecting.jpg" },
  { label: "Cleanroom Stirred-Tank Bioreactor", url: "/images/pillars/bioprocess-kinetics.jpg" },
  { label: "Tubular Microalgae Array", url: "/images/pillars/circular-bioeconomy.jpg" },
  { label: "HPLC Analytics Unit", url: "/images/instruments/hplc.jpg" },
];

/**
 * Client-side Canvas Image Compression:
 * Scales large photos (from mobile/DSLR) to max 1600x1200 and converts to WebP.
 * Falls back cleanly to the original file if browser canvas decoding/WebP encoding fails,
 * letting server-side Sharp handle conversion safely.
 */
async function compressImageOnClient(
  file: File,
  maxWidth = 1600,
  maxHeight = 1200,
  quality = 0.84
): Promise<{ fileToUpload: File; preCompressed: boolean }> {
  // Skip client-side re-encoding for small files (< 180 KB) or GIFs
  if (file.size < 180 * 1024 || file.type === "image/gif") {
    return { fileToUpload: file, preCompressed: false };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = document.createElement("img");

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ fileToUpload: file, preCompressed: false });
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (blob && blob.size > 0 && blob.size < file.size) {
              const mime = blob.type || "image/webp";
              const ext = mime === "image/webp" ? ".webp" : mime === "image/png" ? ".png" : ".jpg";
              const nextName = file.name.replace(/\.[^/.]+$/, "") + ext;
              resolve({
                fileToUpload: new File([blob], nextName, { type: mime }),
                preCompressed: true,
              });
            } else {
              resolve({ fileToUpload: file, preCompressed: false });
            }
          },
          "image/webp",
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ fileToUpload: file, preCompressed: false });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fall back to sending original file to server-side Sharp
      resolve({ fileToUpload: file, preCompressed: false });
    };

    img.src = objectUrl;
  });
}

export function MediaPicker({
  value,
  onChange,
  label = "Select or Upload Image",
  folder = "activities",
}: MediaPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"upload" | "library" | "presets" | "link">(
    "upload"
  );

  // Direct Upload State
  const [dragActive, setDragActive] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<string | null>(null);
  const [compressionMetrics, setCompressionMetrics] = React.useState<{
    originalKb: number;
    compressedKb: number;
    savedPercent: number;
  } | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = React.useState(false);

  // Media Library State
  const [libraryItems, setLibraryItems] = React.useState<LibraryMediaItem[]>([]);
  const [libraryLoading, setLibraryLoading] = React.useState(false);
  const [libraryError, setLibraryError] = React.useState<string | null>(null);
  const [libraryQuery, setLibraryQuery] = React.useState("");

  // Link & Alt State
  const [urlInput, setUrlInput] = React.useState(value || "");
  const [altInput, setAltInput] = React.useState("");

  React.useEffect(() => {
    setUrlInput(value || "");
    setPreviewBroken(false);
  }, [value]);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadMediaLibrary = React.useCallback(async (search = "") => {
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/admin/media${qs}`, { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Could not load Media Library");
      }
      const data = await res.json();
      setLibraryItems(Array.isArray(data.items) ? data.items : []);
    } catch (err: unknown) {
      setLibraryError(err instanceof Error ? err.message : "Failed to load Media Library");
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open && activeTab === "library") {
      loadMediaLibrary(libraryQuery);
    }
  }, [open, activeTab, libraryQuery, loadMediaLibrary]);

  const handleClear = () => {
    setUrlInput("");
    setCompressionMetrics(null);
    setPreviewBroken(false);
    onChange("");
  };

  const processAndUploadFile = async (rawFile: File) => {
    const allowedExt = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(rawFile.name);
    if (!rawFile.type.startsWith("image/") && !allowedExt) {
      setUploadError("Please select a valid image file (JPEG, PNG, WebP, GIF, or AVIF).");
      return;
    }

    if (rawFile.size > 12 * 1024 * 1024) {
      setUploadError("File exceeds the 12 MB upload limit. Please choose a smaller image.");
      return;
    }

    setUploading(true);
    setUploadError(null);
    setUploadProgress("Preparing image for upload...");

    try {
      const originalKb = Math.round(rawFile.size / 1024);

      const { fileToUpload, preCompressed } = await compressImageOnClient(rawFile);
      const preparedKb = Math.round(fileToUpload.size / 1024);

      setUploadProgress(
        preCompressed
          ? `Optimized ${originalKb} KB → ${preparedKb} KB. Uploading to cloud storage...`
          : `Uploading ${originalKb} KB to cloud storage...`
      );

      const formData = new FormData();
      formData.append("file", fileToUpload);
      formData.append("folder", folder);
      formData.append("alt", altInput.trim() || rawFile.name.replace(/\.[^/.]+$/, ""));

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Upload failed with status ${res.status}`);
      }

      const data = await res.json();

      setCompressionMetrics({
        originalKb,
        compressedKb: data.sizeKb,
        savedPercent:
          originalKb > 0 ? Math.max(0, Math.round((1 - data.sizeKb / originalKb) * 100)) : 0,
      });

      onChange(data.url);
      setUrlInput(data.url);
      setAltInput("");
      setPreviewBroken(false);
      setOpen(false);
    } catch (err: unknown) {
      console.error("Direct upload failed:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processAndUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleApplyLink = () => {
    const cleaned = urlInput.trim();
    if (cleaned) {
      onChange(cleaned);
      setUrlInput(cleaned);
      setPreviewBroken(false);
      setOpen(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {label}
        </label>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[11px] font-semibold text-[var(--danger)] hover:underline flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Current Preview or Upload Button */}
      {value ? (
        <div className="space-y-2">
          <div className="relative w-full h-44 rounded-md border border-[var(--border)] overflow-hidden bg-[var(--surface-raised)] group shadow-xs">
            {previewBroken ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-amber-600 dark:text-amber-400 p-4 text-center">
                <AlertCircle className="w-6 h-6" />
                <span className="text-xs font-semibold">Image preview could not load</span>
                <span className="text-[11px] text-[var(--text-muted)] truncate max-w-full font-mono">
                  {value}
                </span>
              </div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={value}
                alt="Selected preview"
                onError={() => setPreviewBroken(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            )}

            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-4">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setOpen(true)}
                className="gap-1.5 bg-white text-black hover:bg-neutral-100 shadow-md font-semibold"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Change / Upload New</span>
              </Button>
              <span className="text-[11px] text-white/90 truncate max-w-xs font-mono">
                {value}
              </span>
            </div>

            {compressionMetrics && (
              <div className="absolute bottom-2 left-2 bg-emerald-600/90 backdrop-blur-md text-white text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1 shadow-sm">
                <CheckCircle2 className="w-3 h-3" />
                <span>
                  Uploaded: {compressionMetrics.compressedKb} KB ({compressionMetrics.savedPercent}%
                  smaller)
                </span>
              </div>
            )}
          </div>

          <div className="flex gap-2 items-center">
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value.trim())}
              placeholder="Paste Image URL directly (https://... or /images/...)"
              className="text-xs font-mono"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(true)}
              className="shrink-0 text-xs gap-1"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload / Library</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full h-32 rounded-md border-2 border-dashed border-[var(--border)] hover:border-[var(--brand-primary)] bg-[var(--surface)] hover:bg-[var(--surface-raised)] transition-all flex flex-col items-center justify-center gap-2 text-[var(--text-muted)] hover:text-[var(--brand-primary)] group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-md bg-[var(--surface-raised)] group-hover:bg-[var(--brand-primary)]/10 flex items-center justify-center transition-colors">
              <UploadCloud className="w-5 h-5 text-[var(--brand-primary)]" />
            </div>
            <div className="text-center">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Upload Photo or Pick from Media Library
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Auto-optimized WebP stored in Supabase cloud storage
              </p>
            </div>
          </button>

          <div className="flex gap-2 items-center">
            <Input
              value={urlInput}
              onChange={(e) => {
                const cleaned = e.target.value.trim();
                setUrlInput(cleaned);
                onChange(cleaned);
              }}
              placeholder="Or paste direct Image URL (https://... or /images/...)"
              className="text-xs font-mono"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(true)}
              className="shrink-0 text-xs gap-1"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload / Library</span>
            </Button>
          </div>
        </div>
      )}

      {/* Main Upload / Media Dialog */}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        size="3xl"
        title="Upload or Choose Laboratory Image"
        description="Upload a photo directly to cloud storage, pick an already-uploaded image from your Media Library, or paste a URL."
      >
        <div className="space-y-4">
          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-md bg-[var(--surface-raised)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                activeTab === "upload"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload New</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                activeTab === "library"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Media Library</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("presets")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                activeTab === "presets"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Lab Presets</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("link")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                activeTab === "link"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Paste URL</span>
            </button>
          </div>

          {/* TAB 1: DIRECT FILE UPLOAD */}
          {activeTab === "upload" && (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif,.jpg,.jpeg,.png,.webp,.gif,.avif"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    processAndUploadFile(e.target.files[0]);
                  }
                }}
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Photo Description / Alt Text (Optional)
                </label>
                <Input
                  placeholder="Describe the photo before uploading..."
                  value={altInput}
                  onChange={(e) => setAltInput(e.target.value)}
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragActive(false);
                }}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`relative w-full h-44 rounded-md border-2 border-dashed transition-all flex flex-col items-center justify-center p-6 text-center cursor-pointer ${
                  dragActive
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 scale-[1.01]"
                    : "border-[var(--border)] bg-[var(--surface-raised)]/40 hover:border-[var(--brand-primary)] hover:bg-[var(--surface-raised)]"
                }`}
              >
                {uploading ? (
                  <div className="space-y-2 flex flex-col items-center">
                    <Loader2 className="w-8 h-8 text-[var(--brand-primary)] animate-spin" />
                    <p className="text-xs font-semibold text-[var(--brand-primary)]">
                      {uploadProgress || "Optimizing & uploading photo..."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 flex flex-col items-center">
                    <div className="w-12 h-12 rounded-md bg-[var(--brand-primary)]/10 flex items-center justify-center text-[var(--brand-primary)]">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Click to select or drag &amp; drop photo
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5">
                        JPEG, PNG, WebP, GIF, or AVIF up to 12 MB (auto-converted to WebP)
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {uploadError && (
                <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="p-3 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--text-secondary)] space-y-1">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <FileCheck className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>Automatic Cloud Optimization</span>
                </div>
                <p className="text-[var(--text-muted)] font-light leading-relaxed">
                  Uploaded photos are automatically resized, converted to fast WebP format, stored in
                  Supabase cloud storage under <code className="text-[10px]">{folder}</code>, and
                  catalogued in your Media Library.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: UPLOADED MEDIA LIBRARY */}
          {activeTab === "library" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Search uploaded photos by name or folder..."
                    className="pl-8 text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => loadMediaLibrary(libraryQuery)}
                  disabled={libraryLoading}
                  className="shrink-0 gap-1 text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${libraryLoading ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </Button>
              </div>

              {libraryError && (
                <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-red-600 text-xs">
                  {libraryError}
                </div>
              )}

              {libraryLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--brand-primary)]" />
                  <span>Loading uploaded photos...</span>
                </div>
              ) : libraryItems.length === 0 ? (
                <div className="py-10 text-center rounded-md border border-dashed border-[var(--border)] text-xs text-[var(--text-muted)] space-y-2">
                  <p>No uploaded photos found.</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveTab("upload")}
                  >
                    Upload First Photo
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {libraryItems.map((item) => {
                    const isSelected = value === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onChange(item.url);
                          setUrlInput(item.url);
                          setPreviewBroken(false);
                          setOpen(false);
                        }}
                        className={`rounded-md border overflow-hidden text-left transition-all flex flex-col ${
                          isSelected
                            ? "border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)] bg-[var(--brand-primary)]/5"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand-primary)]"
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full bg-[var(--surface-raised)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={item.alt}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          {item.folder && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono bg-black/70 text-white">
                              {item.folder}
                            </span>
                          )}
                        </div>
                        <div className="p-2 space-y-0.5">
                          <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                            {item.alt}
                          </p>
                          <p className="text-[10px] font-mono text-[var(--text-muted)]">
                            {Math.max(1, Math.round(item.bytes / 1024))} KB ·{" "}
                            {item.format.toUpperCase()}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LAB LIBRARY PRESETS */}
          {activeTab === "presets" && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)]">
                Select a built-in verified photograph from the laboratory starter archive:
              </p>
              <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {LAB_PRESETS.map((p) => {
                  const isSelected = urlInput === p.url || value === p.url;
                  return (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => {
                        onChange(p.url);
                        setUrlInput(p.url);
                        setPreviewBroken(false);
                        setOpen(false);
                      }}
                      className={`relative flex items-center gap-2 p-2 rounded-md border text-left transition-all group ${
                        isSelected
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 ring-1 ring-[var(--brand-primary)]"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand-primary)] hover:bg-[var(--surface-raised)]"
                      }`}
                    >
                      <div className="relative w-12 h-12 rounded overflow-hidden shrink-0 bg-[var(--surface-raised)]">
                        <Image src={p.url} alt={p.label} fill className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {p.label}
                        </p>
                        <p className="text-[10px] text-[var(--brand-primary)] font-medium">
                          Select preset →
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: PASTE LINK */}
          {activeTab === "link" && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  IMAGE URL OR LOCAL PATH
                </label>
                <Input
                  placeholder="/images/... or https://..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              </div>

              {urlInput.trim() &&
                (urlInput.trim().startsWith("/") || /^https?:\/\/.+/i.test(urlInput.trim())) && (
                  <div className="relative w-full h-36 rounded-md border border-[var(--border)] overflow-hidden bg-[var(--surface-raised)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={urlInput.trim()}
                      alt="Preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!urlInput.trim()}
                  onClick={handleApplyLink}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Apply Image Link</span>
                </Button>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
