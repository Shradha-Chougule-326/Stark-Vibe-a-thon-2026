import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old staff login address (bookmarks) → the shared sign-in page.
  async redirects() {
    return [{ source: "/manage/login", destination: "/login", permanent: true }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
