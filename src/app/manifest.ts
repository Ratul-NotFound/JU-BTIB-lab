import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bioresources Technology & Industrial Biotechnology Laboratory (BTIB Lab)",
    short_name: "BTIB Lab",
    description:
      "Official web platform and laboratory management portal of BTIB Lab, Department of Biotechnology & Genetic Engineering, Jahangirnagar University, Savar, Dhaka-1342.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#F8FAFC",
    theme_color: "#0092B8",
    lang: "en",
    dir: "ltr",
    categories: ["education", "science", "productivity"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Book Equipment",
        short_name: "Book",
        description: "Reserve BTIB laboratory instruments with live slot checking",
        url: "/portal/book",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Scholar Portal",
        short_name: "Portal",
        description: "View your reservations, work logbook, and lab bulletins",
        url: "/portal",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Publications",
        short_name: "Papers",
        description: "Browse peer-reviewed BTIB Lab research publications",
        url: "/publications",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Lab Notices",
        short_name: "Notices",
        description: "Read safety alerts, equipment updates, and academic deadlines",
        url: "/portal/notices",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
