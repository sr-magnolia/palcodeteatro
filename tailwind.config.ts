import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "palco-gold": "#C9A84C",
        "palco-gold-light": "#E2C475",
        "palco-crimson": "#8B1A1A",
        "palco-crimson-light": "#B02020",
        "palco-dark": "#0D0D0D",
        "palco-dark-2": "#1A1A1A",
        "palco-surface": "#1A1A1A",
        "palco-surface-2": "#242424",
        "palco-border": "#2E2E2E",
      },
      fontFamily: {
        serif: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};

export default config;
