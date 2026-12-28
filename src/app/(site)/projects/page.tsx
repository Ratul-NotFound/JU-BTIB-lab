import * as React from "react";
import { Metadata } from "next";
import { getProjects } from "@/server/queries/projects";
import { ProjectsListClient } from "./projects-client";
import {
  buildPageMetadata,
  getCollectionPageJsonLd,
  safeJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Projects & Innovations",
  description:
    "Explore current and completed biotechnology projects at BTIB Lab, including Bangladesh's 250L Liquid-Tree microalgae photobioreactor, enzyme kinetics, and bioplastics.",
  path: "/projects",
  keywords: [
    "Liquid Tree Bangladesh",
    "Liquid Tree photobioreactor Jahangirnagar University",
    "biotechnology projects Bangladesh",
    "compostable bioplastics research",
  ],
});

export const revalidate = 60;

export default async function ProjectsPage() {
  const projects = await getProjects();
  const collectionJsonLd = getCollectionPageJsonLd({
    name: "Research Projects & Field Deployments — BTIB Lab",
    description:
      "Current and completed translational biotechnology projects at BTIB Lab, Jahangirnagar University.",
    path: "/projects",
    items: projects.map((p) => ({ name: p.title, path: `/projects/${p.slug}` })),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-16 space-y-5 sm:space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />
      {/* Header */}
      <section className="space-y-2 sm:space-y-4 max-w-4xl">
        <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black font-sans tracking-tight text-[var(--text-primary)] leading-[1.12] sm:leading-[1.08]">
          Research Projects & Field Deployments
        </h1>

        <p className="text-xs sm:text-base lg:text-lg text-[var(--text-secondary)] leading-relaxed font-light">
          From benchtop fermentation kinetic optimization to the 250-liter Liquid-Tree urban carbon capture
          prototypes operating on the campus of Jahangirnagar University, explore our translational research efforts.
        </p>
      </section>

      {/* Interactive client filter and cards */}
      <ProjectsListClient projects={projects} />
    </div>
  );
}
