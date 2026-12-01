/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"), panel: v("panel"), elev: v("elev"), line: v("line"), line2: v("line2"),
        fg: v("fg"), muted: v("muted"), subtle: v("subtle"),
        accent: v("accent"), "accent-fg": v("accent-fg"),
        ok: v("ok"), warn: v("warn"), err: v("err"), brand: v("brand"),
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        "fade-in": { from: { opacity: 0, transform: "translateY(4px)" }, to: { opacity: 1, transform: "none" } },
        "pulse-ring": { "0%,100%": { opacity: 0.35 }, "50%": { opacity: 1 } },
        shimmer: { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(100%)" } },
      },
      animation: {
        "fade-in": "fade-in .18s ease-out",
        "pulse-ring": "pulse-ring 1.1s ease-in-out infinite",
        shimmer: "shimmer 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
