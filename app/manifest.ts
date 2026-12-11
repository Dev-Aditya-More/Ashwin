import type { MetadataRoute } from "next";

// Makes the admin portal installable (Windows / Android / iOS "Add to Home Screen") like the
// original ASHWIN PWA. Data stays in the cloud, so every installed device sees the same records.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ashwin Creations — Business Control Center",
    short_name: "Ashwin Creations",
    description: "Ashwin Creations business management dashboard and ledgers",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5fa",
    theme_color: "#813C95",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
