"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Download, RefreshCw, Share, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = "btib_pwa_install_dismissed_at";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function isDismissedRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function PwaProvider() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(true);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [isOffline, setIsOffline] = React.useState(false);
  const [waitingWorker, setWaitingWorker] = React.useState<ServiceWorker | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    setIsOffline(!window.navigator.onLine);
    setDismissed(isDismissedRecently());

    // Detect iOS Safari (no beforeinstallprompt support)
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) && !("MSStream" in window);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari && !standalone) {
      setShowIosHint(true);
    }

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setIsStandalone(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    // Register Service Worker cleanly after load
    let registrationRef: ServiceWorkerRegistration | null = null;
    if ("serviceWorker" in navigator) {
      const register = async () => {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          });
          registrationRef = reg;

          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }

          reg.addEventListener("updatefound", () => {
            const nextWorker = reg.installing;
            if (!nextWorker) return;
            nextWorker.addEventListener("statechange", () => {
              if (
                nextWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setWaitingWorker(nextWorker);
              }
            });
          });
        } catch (err) {
          console.warn("[PWA] Service worker registration failed:", err);
        }
      };

      if (document.readyState === "complete") {
        register();
      } else {
        window.addEventListener("load", register, { once: true });
      }
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      void registrationRef;
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setIsStandalone(true);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  };

  const isAdminRoute = pathname?.startsWith("/admin");
  const showInstallPill =
    !isStandalone && !dismissed && !isAdminRoute && (Boolean(deferredPrompt) || showIosHint);

  return (
    <>
      {/* Offline status indicator (visible only when disconnected) */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 px-3 py-2 rounded-md border border-amber-500/30 bg-[var(--surface)]/95 backdrop-blur-md text-xs text-amber-600 dark:text-amber-400 shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono font-semibold">Offline mode</span>
        </div>
      )}

      {/* Service Worker update notification pill */}
      {waitingWorker && !isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 px-3.5 py-2 rounded-md border border-[var(--brand-primary)]/40 bg-[var(--surface)]/95 backdrop-blur-md text-xs text-[var(--text-primary)] shadow-lg"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
          <span>App update available</span>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white transition-colors"
          >
            Refresh
          </button>
        </div>
      )}

      {/* Compact, non-intrusive PWA Install Pill */}
      {showInstallPill && !isOffline && !waitingWorker && (
        <div
          role="region"
          aria-label="Install BTIB Lab App"
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2.5 pl-3 pr-2 py-2 rounded-md border border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md shadow-lg text-xs max-w-[calc(100vw-2rem)]"
        >
          {deferredPrompt ? (
            <>
              <Download className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
              <span className="text-[var(--text-primary)] font-medium truncate">
                Install BTIB Lab App
              </span>
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white transition-colors shrink-0"
              >
                Install
              </button>
            </>
          ) : (
            <>
              <Share className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
              <span className="text-[var(--text-secondary)] truncate">
                Install: tap <strong className="text-[var(--text-primary)]">Share</strong> →{" "}
                <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>
              </span>
            </>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-raised)] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
