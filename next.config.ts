import type { NextConfig } from "next";

// In production one domain serves everything (CloudFront + load balancer):
//   /                → this web app
//   /api/v1/...      → Quiz API
//   /live/{PIN}/...  → the game server that owns the PIN
// In development the web app forwards the Quiz API paths, so the IS Quiz session cookie
// is first-party on http://localhost:7100. Live games connect to the address the API returns.
const api = process.env.ISQUIZ_API_URL ?? "http://localhost:8100";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Our own pages only: paper cards are read with the camera, and students record spoken or filmed answers.
          // On every page, because moving between pages keeps the rules of the page that was opened first.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      // A student's profile page is never public: no search engine lists it and no browser or proxy keeps it.
      ...["/profile", "/profile/:path*"].map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      })),
    ];
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${api}/api/:path*` },
      // IS Quiz's public key, for schools' own systems to check the requests IS Quiz signs.
      { source: "/.well-known/jwks.json", destination: `${api}/.well-known/jwks.json` },
    ];
  },
};

export default nextConfig;
