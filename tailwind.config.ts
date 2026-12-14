import type { Config } from "tailwindcss";

// Design tokens theo mục 8.2 – 8.3 của Project Plan
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#172B4D",
        primary: { DEFAULT: "#2563EB", hover: "#1D4ED8" },
        success: "#16A34A",
        warning: "#D97706",
        danger: "#DC2626",
        bg: "#F1F5F9",
        surface: "#FFFFFF",
        ink: { DEFAULT: "#0F172A", muted: "#64748B" },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "Arial", "sans-serif"],
      },
      fontSize: {
        page: ["24px", { lineHeight: "32px", fontWeight: "600" }],
        section: ["18px", { lineHeight: "26px", fontWeight: "600" }],
        body: ["14px", { lineHeight: "22px" }],
        table: ["13px", { lineHeight: "20px" }],
        helper: ["12px", { lineHeight: "16px" }],
      },
      borderRadius: { card: "10px", ctl: "8px" },
      spacing: { sidebar: "240px", topbar: "64px" },
    },
  },
  plugins: [],
};

export default config;
