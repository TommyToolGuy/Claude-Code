import type { NextConfig } from "next";

/**
 * DEPLOY_TARGET=cloudflare is set by the Cloudflare build scripts (npm run cf:build / cf:deploy).
 * It swaps in the Workers-compatible database client. Local development uses the Node.js client.
 */
const onCloudflare = process.env.DEPLOY_TARGET === "cloudflare";

const nextConfig: NextConfig = {
  // Cache Components is off because the Cloudflare adapter doesn't fully support it yet
  // (github.com/opennextjs/opennextjs-cloudflare/pull/1318). Revisit when it ships.
  cacheComponents: false,
  env: { DEPLOY_TARGET: process.env.DEPLOY_TARGET ?? "node" },
  poweredByHeader: false,
  // Serve images as-is. Cloudflare Workers has no built-in image resizer; images are pre-sized instead.
  images: { unoptimized: true },
  // Prisma's Workers client loads a .wasm file in a way that makes the build tracer think it needs
  // every file in the project. Exclude tools that never run on the server so the Worker stays small.
  outputFileTracingExcludes: onCloudflare
    ? {
        "*": [
          "node_modules/prisma/**",
          "node_modules/@prisma/dev/**",
          "node_modules/@prisma/studio-core/**",
          "node_modules/@prisma/engines/**",
          "node_modules/@prisma/fetch-engine/**",
          "node_modules/@electric-sql/**",
          "node_modules/@next/swc-*/**",
          "node_modules/@esbuild/**",
          "node_modules/esbuild/**",
          "node_modules/typescript/**",
          "node_modules/eslint*/**",
          "node_modules/@eslint/**",
          "node_modules/@typescript-eslint/**",
          "node_modules/vitest/**",
          "node_modules/@vitest/**",
          "node_modules/vite/**",
          "node_modules/wrangler/**",
          "node_modules/miniflare/**",
          "node_modules/workerd/**",
          "node_modules/@cloudflare/workerd-*/**",
          "node_modules/@tailwindcss/**",
          "node_modules/tailwindcss/**",
          "node_modules/lightningcss*/**",
          "node_modules/@img/**",
          "node_modules/sharp/**",
          "node_modules/tsx/**",
          "node_modules/@aws-sdk/**",
          "node_modules/@smithy/**",
          "src/generated/prisma/**",
          "prisma/**",
          "docs/**",
          "tests/**",
          ".open-next/**",
          ".wrangler/**",
        ],
      }
    : undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    resolveAlias: onCloudflare ? { "@/generated/prisma/client": "./src/generated/prisma-cf/client.ts" } : {},
  },
  async headers() {
    // Basic security headers for every page.
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings (like Hyperdrive) when testing Cloudflare locally.
if (onCloudflare && process.env.NODE_ENV === "development") {
  import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
}
