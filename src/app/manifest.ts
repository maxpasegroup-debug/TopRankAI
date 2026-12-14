import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TopRank AI",
    short_name: "TopRank AI",
    description: "Daily exam practice and revision with EVA.",
    lang: "en-IN",
    scope: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f7",
    theme_color: "#800b37",
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/app-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
