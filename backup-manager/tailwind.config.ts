import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b1220",
        panel: "#111a2e",
        line: "#24304d",
        accent: "#38bdf8",
        ok: "#34d399",
        warn: "#fbbf24",
        bad: "#f87171",
      },
      boxShadow: {
        soft: "0 18px 50px rgba(2, 6, 23, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
