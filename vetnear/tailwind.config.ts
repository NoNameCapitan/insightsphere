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
        // Ochre tints — the one warm accent, never for urgent actions ("peach" is the historical name).
        peach: { DEFAULT: v("peach"), 50: v("peach-50"), 100: v("peach-100"), 200: v("peach-200"), 700: v("peach-700") },
        brand: {
          DEFAULT: v("brand"), 50: v("brand-50"), 100: v("brand-100"), 200: v("brand-200"), 300: v("brand-300"),
          400: v("brand-400"), 500: v("brand"), 600: v("brand-600"), 700: v("brand-700"), 800: v("brand-800"), 900: v("brand-900"),
        },
        // Brick red — reserved strictly for urgent help.
        emergency: { DEFAULT: v("emergency"), 50: v("emergency-50"), 100: v("emergency-100"), 600: v("emergency-600"), 700: v("emergency-700") },
        amber: { DEFAULT: v("amber") },
      },
      fontFamily: {
        // Both self-hosted typefaces include Ukrainian Cyrillic.
        display: ["var(--font-atlas-display)"],
        sans: ["'Manrope Variable'", "'Manrope Fallback'", "system-ui", "-apple-system", "'Segoe UI'", "sans-serif"],
      },
      // The smallest text is still read at arm's length, at night, one-handed.
      fontSize: { xs: ["0.84rem", { lineHeight: "1.25rem" }], sm: ["0.92rem", { lineHeight: "1.4rem" }] },
      // 1.63 — a sheet of paper has corners. Controls and panels share a cut
      // corner; only filter chips and round buttons stay round (rounded-full).
      borderRadius: {
        xl: "4px",
        "2xl": "4px",
        "3xl": "6px",
      },
      // Ink lies flat. Only what floats over the page (a menu, a map card) casts a shadow.
      boxShadow: {
        card: "none",
        pop: "0 18px 40px -22px rgb(20 47 40 / 0.45)",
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
