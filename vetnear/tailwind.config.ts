import type { Config } from "tailwindcss";

// Shared paper and ink for the Kyiv atlas. Emergency actions retain their own red.
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Colours are CSS-variable channels (src/app/theme.css) so the night atlas can swap them
      // while Tailwind opacity modifiers (text-ink/60, bg-brand/10…) keep working.
      colors: {
        ink: v("ink"),
        canvas: v("canvas"),
        surface: v("surface"),
        // Apricot — the single warm accent. Emotion only, never for urgent actions.
        peach: { DEFAULT: v("peach"), 50: v("peach-50"), 100: v("peach-100"), 200: v("peach-200"), 700: v("peach-700") },
        brand: {
          DEFAULT: v("brand"), 50: v("brand-50"), 100: v("brand-100"), 200: v("brand-200"), 300: v("brand-300"),
          400: v("brand-400"), 500: v("brand"), 600: v("brand-600"), 700: v("brand-700"), 800: v("brand-800"), 900: v("brand-900"),
        },
        // Warm coral red — reserved strictly for emergency.
        emergency: { DEFAULT: v("emergency"), 50: v("emergency-50"), 100: v("emergency-100"), 600: v("emergency-600"), 700: v("emergency-700") },
        amber: { DEFAULT: v("amber") },
      },
      fontFamily: {
        // Both self-hosted typefaces include Ukrainian Cyrillic.
        display: ["var(--font-atlas-display)"],
        sans: ["'Manrope Variable'", "'Manrope Fallback'", "system-ui", "-apple-system", "'Segoe UI'", "sans-serif"],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
        "3xl": "1.5rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,80,72,0.04), 0 14px 30px -22px rgba(11,80,72,0.22)",
        pop: "0 26px 58px -32px rgba(11,80,72,0.32)",
      },
      keyframes: {
        ping2: {
          "0%": { transform: "scale(1)", opacity: "0.55" },
          "80%, 100%": { transform: "scale(2.4)", opacity: "0" },
        },
        rise: {
          "0%": { transform: "translateY(8px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
      },
      animation: {
        ping2: "ping2 2.4s cubic-bezier(0,0,0.2,1) infinite",
        rise: "rise 0.45s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
