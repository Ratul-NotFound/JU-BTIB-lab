import { ImageResponse } from "next/og";
import { getTeamMemberBySlug } from "@/server/queries/team";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function TeamOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const member = await getTeamMemberBySlug(slug).catch(() => null);

  const name = member?.name || "Researcher — BTIB Lab";
  const role = member?.title || "Investigator, BTIB Lab";
  const bio =
    member?.bio ||
    "Department of Biotechnology & Genetic Engineering, Jahangirnagar University.";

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
          background: "linear-gradient(135deg, #09111B 0%, #0F2027 55%, #11323A 100%)",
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
            }}
          >
            RESEARCHER PROFILE
          </span>
          <span style={{ fontSize: "18px", color: "#94A3B8", fontWeight: 600 }}>
            BTIB Lab · Jahangirnagar University
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "1000px" }}>
          <h1 style={{ fontSize: "52px", fontWeight: 800, lineHeight: 1.12, margin: 0 }}>
            {name}
          </h1>
          <p style={{ fontSize: "26px", fontWeight: 600, margin: 0, color: "#2DD4BF" }}>
            {role}
          </p>
          <p style={{ fontSize: "21px", lineHeight: 1.4, margin: 0, color: "#CBD5E1" }}>
            {bio.length > 165 ? `${bio.slice(0, 162)}...` : bio}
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
          <span style={{ color: "#2DD4BF" }}>btiblab.ju.edu.bd/team</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
