import { ImageResponse } from "next/og";
import { getProjectBySlug } from "@/server/queries/projects";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ProjectOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug).catch(() => null);

  const title = project?.title || "Research Project — BTIB Lab";
  const summary =
    project?.summary ||
    "Translational biotechnology research at Jahangirnagar University.";
  const badge = project?.status ? `PROJECT · ${project.status}` : "RESEARCH PROJECT";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #09111B 0%, #0E2329 60%, #133841 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span
            style={{
              padding: "8px 18px",
              borderRadius: "999px",
              background: "rgba(20, 184, 166, 0.16)",
              border: "1px solid rgba(45, 212, 191, 0.45)",
              color: "#2DD4BF",
              fontSize: "16px",
              fontWeight: 700,
              letterSpacing: "0.06em",
            }}
          >
            {badge}
          </span>
          <span style={{ fontSize: "18px", color: "#94A3B8", fontWeight: 600 }}>
            BTIB Lab · Jahangirnagar University
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "1020px" }}>
          <h1 style={{ fontSize: "48px", fontWeight: 800, lineHeight: 1.15, margin: 0 }}>
            {title}
          </h1>
          <p
            style={{
              fontSize: "22px",
              lineHeight: 1.4,
              margin: 0,
              color: "#CBD5E1",
            }}
          >
            {summary.length > 180 ? `${summary.slice(0, 177)}...` : summary}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "20px",
            fontSize: "16px",
            color: "#94A3B8",
          }}
        >
          <span>Department of Biotechnology & Genetic Engineering</span>
          <span style={{ color: "#2DD4BF" }}>btiblab.ju.edu.bd/projects</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
