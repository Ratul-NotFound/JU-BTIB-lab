import { ImageResponse } from "next/og";

export const alt =
  "BTIB Lab — Bioresources Technology & Industrial Biotechnology Laboratory, Jahangirnagar University";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "14px",
              height: "42px",
              borderRadius: "4px",
              background: "#14B8A6",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "#2DD4BF",
              }}
            >
              BTIB LAB · BGE · JAHANGIRNAGAR UNIVERSITY (JU)
            </span>
            <span style={{ fontSize: "15px", color: "#94A3B8" }}>
              Department of Biotechnology & Genetic Engineering · Savar, Dhaka-1342
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "980px" }}>
          <h1
            style={{
              fontSize: "52px",
              fontWeight: 800,
              lineHeight: 1.12,
              margin: 0,
              color: "#FFFFFF",
            }}
          >
            Bioresources Technology & Industrial Biotechnology Laboratory
          </h1>
          <p
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              margin: 0,
              color: "#CBD5E1",
            }}
          >
            From bioresource to bioproduct — microbial biotechnology, fermentation kinetics,
            enzyme immobilization & 250L urban microalgae photobioreactors.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "20px",
            fontSize: "16px",
            color: "#94A3B8",
          }}
        >
          <span>Established 2012 · Translational Research Facility</span>
          <span style={{ color: "#2DD4BF", fontWeight: 700 }}>btiblab.ju.edu.bd</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
