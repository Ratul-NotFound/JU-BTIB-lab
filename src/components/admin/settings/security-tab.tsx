"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { changePasswordAction } from "@/server/actions/auth";
import { FieldLabel, SectionBlock } from "./primitives";
import { CheckCircle2, Circle, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";

export function SecurityTab() {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const hasMinLength = newPassword.length >= 8;
  const matches = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLength) {
      toast("New password must be at least 8 characters long", "error");
      return;
    }
    if (!matches) {
      toast("New password and confirmation do not match", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await changePasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      if (!res.success) {
        toast(res.error || "Failed to update password", "error");
      } else {
        toast("Password updated. Redirecting to sign in...", "success");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => {
          window.location.href = "/admin/login";
        }, 1200);
      }
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : "Failed to update password",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-6">
      <SectionBlock
        title="Change Password"
        description="Update your administrator sign-in password. For security, you will be asked to sign in again afterward."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabel>Current Password</FieldLabel>
            <div className="relative">
              <Input
                required
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((s) => !s)}
                aria-label={showCurrent ? "Hide current password" : "Show current password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1.5"
              >
                {showCurrent ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <FieldLabel>New Password</FieldLabel>
            <div className="relative">
              <Input
                required
                minLength={8}
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Choose a strong new password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNew((s) => !s)}
                aria-label={showNew ? "Hide new password" : "Show new password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1.5"
              >
                {showNew ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <FieldLabel>Confirm New Password</FieldLabel>
            <Input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
            />
          </div>

          <div className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--surface-raised)]/40 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--bio-teal)]" />
              <span>Password Checklist</span>
            </div>
            <div className="space-y-1 text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                {hasMinLength ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Circle className="w-3.5 h-3.5" />
                )}
                <span>At least 8 characters long</span>
              </div>
              <div className="flex items-center gap-2">
                {matches ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Circle className="w-3.5 h-3.5" />
                )}
                <span>Both new password fields match</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button
              type="submit"
              isLoading={saving}
              className="min-h-[40px] gap-2 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--btn-primary-fg,#ffffff)]"
            >
              <Lock className="w-4 h-4" />
              <span>Update Password</span>
            </Button>
          </div>
        </div>
      </SectionBlock>
    </form>
  );
}
