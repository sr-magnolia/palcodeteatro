import withNextIntl from "next-intl/plugin";

const nextConfig = withNextIntl("./src/i18n/request.ts")({
  // Additional Next.js config goes here
});

export default nextConfig;
