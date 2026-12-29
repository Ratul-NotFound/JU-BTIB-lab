import * as React from "react";
import { Metadata } from "next";
import { getGalleryAlbums } from "@/server/queries/gallery";
import { GalleryClient } from "./gallery-client";
import { buildPageMetadata, getCollectionPageJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Photographic Archive",
  description:
    "Photographic documentation of research experiments, microbial specimens, photobioreactor installations, and laboratory facilities at BTIB Lab (JU BGE), Jahangirnagar University.",
  path: "/gallery",
  keywords: [
    "JU labs photos",
    "JU BGE laboratory gallery",
    "Jahangirnagar University biotechnology lab photos",
    "Liquid Tree JU photos",
  ],
});

export const revalidate = 60;

export default async function GalleryPage() {
  const albums = await getGalleryAlbums();
  const collectionJsonLd = getCollectionPageJsonLd({
    name: "Laboratory Photographic Archive — BTIB Lab (JU BGE)",
    description:
      "Visual documentation of bioreactor pilots, microbial cultures, and lab facilities at Jahangirnagar University.",
    path: "/gallery",
    items: albums.map((album) => ({ name: album.title })),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-16 space-y-6 sm:space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />
      {/* Header */}
      <section className="space-y-2 sm:space-y-4 max-w-4xl">
        <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black font-sans tracking-tight text-[var(--text-primary)] leading-[1.12] sm:leading-[1.08]">
          Laboratory Visual Documentation
        </h1>

        <p className="text-xs sm:text-base lg:text-lg text-[var(--text-secondary)] leading-relaxed font-light">
          High-resolution photographic documentation of microalgal cultures, photobioreactor deployments, 
          fermentation kinetic trials, and academic field expeditions at Jahangirnagar University.
        </p>
      </section>

      {/* Gallery interactive component */}
      <GalleryClient albums={albums} />
    </div>
  );
}
