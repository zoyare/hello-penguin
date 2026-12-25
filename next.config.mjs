/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  images: { formats: ["image/webp"] },
  async headers() {
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/(icon-192.png|icon-512.png|icon-maskable-512.png|apple-touch-icon.png|og.png|manifest.webmanifest)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/resume-zoyare.pdf", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }, { key: "Content-Disposition", value: "attachment; filename=\"resume-zoyare.pdf\"" }] },
    ];
  },
};
export default nextConfig;
