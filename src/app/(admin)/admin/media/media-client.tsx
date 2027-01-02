"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  Check,
  Copy,
  Link as LinkIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";

export interface MediaItem {
  id: string;
  cloudinaryId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  alt: string;
  folder: string | null;
  createdAt: Date;
}

const FOLDER_OPTIONS = [
  "gallery",
  "banners",
  "projects",
  "research",
  "research-areas",
  "blog",
  "activities",
  "team",
  "instruments",
  "settings",
  "branding",
];

export function MediaClient({ initialData }: { initialData: MediaItem[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [data, setData] = React.useState<MediaItem[]>(initialData);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [modalMode, setModalMode] = React.useState<"upload" | "url">("upload");
  const [folderFilter, setFolderFilter] = React.useState<string>("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<MediaItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    setData(initialData);
  }, [initialData]);

  // Direct Upload State
  const [uploadFolder, setUploadFolder] = React.useState("gallery");
  const [uploadAlt, setUploadAlt] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // External URL State
  const [url, setUrl] = React.useState("");
  const [alt, setAlt] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const uniqueFolders = React.useMemo(() => {
    const set = new Set<string>();
    data.forEach((item) => {
      if (item.folder) set.add(item.folder);
    });
    return Array.from(set).sort();
  }, [data]);

  const filteredData = React.useMemo(() => {
    if (folderFilter === "all") return data;
    return data.filter((item) => item.folder === folderFilter);
  }, [data, folderFilter]);

  const handleDirectUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);

    let successCount = 0;
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", uploadFolder);
        formData.append(
          "alt",
          uploadAlt.trim() || file.name.replace(/\.[^/.]+$/, "") || "Lab photo"
        );

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || `Failed to upload ${file.name}`);
        }
        successCount += 1;
      }

      toast(
        successCount === 1
          ? "Photo uploaded to cloud storage"
          : `${successCount} photos uploaded to cloud storage`,
        "success"
      );
      setDialogOpen(false);
      setUploadAlt("");
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alt.trim()) {
      toast("Alt text is required for accessibility", "error");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), alt: alt.trim() }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to register media");
      }

      toast("Media asset added to library", "success");
      setDialogOpen(false);
      setUrl("");
      setAlt("");
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Registration failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    const previousData = data;
    setDeleting(true);
    setData((prev) => prev.filter((m) => m.id !== id));

    try {
      const res = await fetch(`/api/admin/media?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Deletion blocked");
      }

      toast("Media asset deleted", "success");
      setPendingDelete(null);
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      setData(previousData);
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyUrl = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      toast("Image URL copied", "success");
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast("Could not copy URL", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Media Asset Library
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Cloud-backed photographs stored in Supabase Storage and reusable across every admin
            section.
          </p>
        </div>

        <Button
          onClick={() => {
            setModalMode("upload");
            setDialogOpen(true);
          }}
          size="sm"
          className="gap-1.5 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Upload / Add Photo</span>
        </Button>
      </div>

      {/* Folder Filter Pills */}
      {uniqueFolders.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFolderFilter("all")}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
              folderFilter === "all"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            All ({data.length})
          </button>
          {uniqueFolders.map((folder) => (
            <button
              key={folder}
              type="button"
              onClick={() => setFolderFilter(folder)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                folderFilter === folder
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {folder}
            </button>
          ))}
        </div>
      )}

      {filteredData.length === 0 ? (
        <div className="p-12 text-center rounded border-2 border-dashed border-[var(--border)] bg-[var(--surface)] space-y-3">
          <Upload className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium text-[var(--text-primary)]">
            No media assets found
          </div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            Upload laboratory photos directly to Supabase Storage—they will be auto-compressed to
            WebP and available in every image picker.
          </p>
          <Button
            onClick={() => {
              setModalMode("upload");
              setDialogOpen(true);
            }}
            size="sm"
            variant="outline"
          >
            Upload First Photo
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredData.map((item) => (
            <div
              key={item.id}
              className="rounded border border-[var(--border)] bg-[var(--surface)] overflow-hidden group flex flex-col justify-between"
            >
              <div className="relative w-full aspect-square bg-[var(--surface-raised)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.alt}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                {item.folder && (
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/70 text-white">
                    {item.folder}
                  </span>
                )}
              </div>
              <div className="p-3 space-y-2">
                <p className="text-xs text-[var(--text-secondary)] font-medium line-clamp-2">
                  {item.alt}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {Math.max(1, Math.round(item.bytes / 1024))} KB · {item.format.toUpperCase()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--brand-primary)] hover:bg-[var(--surface-raised)]"
                      title="Copy image URL"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      className="p-1 rounded text-[var(--danger)] hover:bg-[var(--danger-surface)]"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Register Media Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Add Media to Library"
        description="Upload photos directly to Supabase Storage or register an existing image URL."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[var(--surface-raised)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setModalMode("upload")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold transition-all ${
                modalMode === "upload"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload File(s)</span>
            </button>
            <button
              type="button"
              onClick={() => setModalMode("url")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold transition-all ${
                modalMode === "url"
                  ? "bg-[var(--brand-primary)] text-[var(--btn-primary-fg,#ffffff)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Register External URL</span>
            </button>
          </div>

          {modalMode === "upload" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Target Folder
                  </label>
                  <select
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
                  >
                    {FOLDER_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Alt Text / Label (Optional)
                  </label>
                  <Input
                    value={uploadAlt}
                    onChange={(e) => setUploadAlt(e.target.value)}
                    placeholder="Defaults to filename"
                  />
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={(e) => handleDirectUpload(e.target.files)}
              />

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-40 rounded-md border-2 border-dashed border-[var(--border)] hover:border-[var(--brand-primary)] bg-[var(--surface-raised)]/40 flex flex-col items-center justify-center gap-2 transition-colors"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-7 h-7 animate-spin text-[var(--brand-primary)]" />
                    <span className="text-xs font-semibold text-[var(--brand-primary)]">
                      Optimizing &amp; uploading to Supabase...
                    </span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-7 h-7 text-[var(--brand-primary)]" />
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      Click to choose one or more photos
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      JPEG, PNG, WebP, GIF, AVIF up to 12 MB each
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Image URL
                </label>
                <Input
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://... or /images/..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Required Alt Text
                </label>
                <Input
                  required
                  value={alt}
                  onChange={(e) => setAlt(e.target.value)}
                  placeholder="Describe the instrument, person, or experiment..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" isLoading={submitting}>
                  Save to Library
                </Button>
              </div>
            </form>
          )}
        </div>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        size="sm"
        title="Delete media asset?"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            This will remove{" "}
            <strong className="text-[var(--text-primary)]">{pendingDelete?.alt}</strong> from your
            Media Library and cloud storage (blocked automatically if the photo is still used on any
            page).
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={deleting}
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
