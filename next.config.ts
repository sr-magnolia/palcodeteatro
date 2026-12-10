import withNextIntl from "next-intl/plugin";

const nextConfig = withNextIntl("./src/i18n/request.ts")({
  // Native resvg binding must not be bundled; fonts are read from disk at runtime.
  serverExternalPackages: ["@resvg/resvg-js"],
  outputFileTracingIncludes: {
    "/api/cards/generate": ["./node_modules/@fontsource/inter/files/inter-latin-*-normal.woff"],
  },
});

export default nextConfig;
