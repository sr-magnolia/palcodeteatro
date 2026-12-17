import withNextIntl from "next-intl/plugin";

const nextConfig = withNextIntl("./src/i18n/request.ts")({
  // Inline the Amplify Gen 3 backend URL and publishable key into browser code
  // (src/lib/backend-client.ts). Both are public; deployments and
  // `aws amplifygen3 local run` set them.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
  },
  // Native resvg binding must not be bundled; fonts are read from disk at runtime.
  serverExternalPackages: ["@resvg/resvg-js"],
  outputFileTracingIncludes: {
    "/api/cards/generate": ["./node_modules/@fontsource/inter/files/inter-latin-*-normal.woff"],
  },
});

export default nextConfig;
