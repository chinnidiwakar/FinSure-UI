/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Geist",
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        surface: {
          DEFAULT: "rgb(var(--rgb-surface) / <alpha-value>)",
          hover: "rgb(var(--rgb-surface-hover) / <alpha-value>)",
          inset: "rgb(var(--rgb-surface-inset) / <alpha-value>)",
        },
        container: {
          DEFAULT: "rgb(var(--rgb-container) / <alpha-value>)",
          hover: "rgb(var(--rgb-container-hover) / <alpha-value>)",
          inset: "rgb(var(--rgb-container-inset) / <alpha-value>)",
          "inset-hover": "rgb(var(--rgb-container-inset-hover) / <alpha-value>)",
        },
        primary: "rgb(var(--rgb-text-primary) / <alpha-value>)",
        secondary: "rgb(var(--rgb-text-secondary) / <alpha-value>)",
        subdued: "rgb(var(--rgb-text-subdued) / <alpha-value>)",
        inverse: "rgb(var(--rgb-text-inverse) / <alpha-value>)",
        divider: "rgb(var(--rgb-divider) / <alpha-value>)",
        accent: "rgb(var(--rgb-accent) / <alpha-value>)",
        "border-primary": "var(--color-border-primary)",
        "border-secondary": "var(--color-border-secondary)",
        "border-subdued": "var(--color-border-subdued)",
        success: "rgb(var(--rgb-success) / <alpha-value>)",
        destructive: "rgb(var(--rgb-destructive) / <alpha-value>)",
        warning: "rgb(var(--rgb-warning) / <alpha-value>)",
        info: "rgb(var(--rgb-info) / <alpha-value>)",
      },
      boxShadow: {
        "border-xs": "var(--shadow-border-xs)",
        "border-sm": "var(--shadow-border-sm)",
        "border-md": "var(--shadow-border-md)",
      },
      borderRadius: {
        md: "8px",
        lg: "10px",
        xl: "12px",
      },
    },
  },
  plugins: [],
};
