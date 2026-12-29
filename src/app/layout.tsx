import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { PwaProvider } from "@/components/providers/pwa-provider";
import { getSiteSettings } from "@/server/queries/settings";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const BASE_METADATA: Metadata = {
  applicationName: "BTIB Lab",
  title: {
    default: "BTIB Lab (JU BGE) — Biotechnology Laboratory, Jahangirnagar University",
    template: "%s | BTIB Lab — JU BGE, Jahangirnagar University",
  },
  description:
    "Official website of the Bioresources Technology and Industrial Biotechnology Laboratory (BTIB Lab), Department of Biotechnology & Genetic Engineering (JU BGE), Jahangirnagar University, Savar, Dhaka-1342, Bangladesh.",
  keywords: [
    "JU",
    "JU BGE",
    "BGE JU",
    "JU labs",
    "JU research",
    "JU BTIB Lab",
    "JU biotechnology lab",
    "JU genetic engineering",
    "bioresource lab JU",
    "Jahangirnagar University biotechnology",
    "Jahangirnagar University research lab",
    "Department of Biotechnology and Genetic Engineering JU",
    "Liquid Tree JU",
    "BTIB Lab Savar Dhaka",
  ],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BTIB Lab",
  },
  formatDetection: {
    telephone: false,
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "https://btiblab.ju.edu.bd"
  ),
  openGraph: {
    type: "website",
    siteName: "BTIB Lab — JU BGE, Jahangirnagar University",
    title: "BTIB Lab (JU BGE) — Biotechnology Laboratory, Jahangirnagar University",
    description:
      "Bioresources Technology and Industrial Biotechnology Laboratory, Department of Biotechnology & Genetic Engineering (JU BGE), Jahangirnagar University.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "BTIB Lab — JU BGE, Jahangirnagar University" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BTIB Lab (JU BGE) — Jahangirnagar University",
    description:
      "Bioresources Technology and Industrial Biotechnology Laboratory, Department of Biotechnology & Genetic Engineering (JU BGE), Jahangirnagar University.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings().catch(() => null);
  const seoObj =
    settings?.defaultSeo && typeof settings.defaultSeo === "object"
      ? (settings.defaultSeo as Record<string, unknown>)
      : null;

  const googleVerification =
    typeof seoObj?.googleVerification === "string" && seoObj.googleVerification.trim()
      ? seoObj.googleVerification.trim()
      : undefined;

  const customDescription =
    typeof seoObj?.metaDescription === "string" && seoObj.metaDescription.trim()
      ? seoObj.metaDescription.trim()
      : undefined;

  return {
    ...BASE_METADATA,
    ...(customDescription ? { description: customDescription } : {}),
    ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F17" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var strip = function(el) {
                    if (!el || !el.attributes) return;
                    for (var i = el.attributes.length - 1; i >= 0; i--) {
                      var name = el.attributes[i].name;
                      if (name.indexOf('bis_') === 0 || name.indexOf('__processed_') === 0) {
                        el.removeAttribute(name);
                      }
                    }
                  };
                  var observer = new MutationObserver(function(mutations) {
                    for (var i = 0; i < mutations.length; i++) {
                      var m = mutations[i];
                      if (m.type === 'attributes' && m.target) {
                        strip(m.target);
                      }
                    }
                  });
                  observer.observe(document.documentElement, {
                    attributes: true,
                    subtree: true
                  });
                  // Disconnect automatically after initial hydration so INP is never degraded during interaction/animations
                  var stop = function() { try { observer.disconnect(); } catch (e) {} };
                  if (document.readyState === 'complete') {
                    setTimeout(stop, 1200);
                  } else {
                    window.addEventListener('load', function() { setTimeout(stop, 1200); }, { once: true });
                    setTimeout(stop, 4000);
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} font-sans min-h-screen flex flex-col bg-[var(--background)] text-[var(--text-primary)]`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ToastProvider>
            {children}
            <PwaProvider />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
