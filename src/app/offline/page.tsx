import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { WifiOff, Home, BookOpen } from "lucide-react";
import { OfflineRetryButton } from "./offline-retry-button";

export const metadata: Metadata = {
  title: "Offline",
  description: "You are currently offline. Reconnect to access live BTIB Lab services.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function OfflinePage() {
  return (
    <main className="min-h-[80dvh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 text-center space-y-6 shadow-xs">
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-12 h-12 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-2 flex items-center justify-center">
            <Image
              src="/images/btib-logo.png"
              alt="BTIB Lab"
              width={36}
              height={36}
              className="w-full h-full object-contain theme-invert-dark"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <WifiOff className="w-3.5 h-3.5" />
            <span>NETWORK DISCONNECTED</span>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-bold font-sans tracking-tight text-[var(--text-primary)]">
            You&apos;re Currently Offline
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-light">
            BTIB Lab live equipment schedules, portal logins, and uncached pages require an active internet connection. Previously viewed public pages remain accessible offline.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <OfflineRetryButton />
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-primary)] hover:border-[var(--brand-primary)] transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <Link
            href="/publications"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-primary)] hover:border-[var(--brand-primary)] transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Publications</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
