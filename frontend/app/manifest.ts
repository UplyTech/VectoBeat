import type { MetadataRoute } from "next"

/** For the home screen. On an iPhone, push messages only work from there. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VectoBeat",
    short_name: "VectoBeat",
    start_url: "/control-panel",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
