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
          DEFAULT: "var(--color-surface)",
          hover: "var(--color-surface-hover)",
          inset: "var(--color-surface-inset)",
        },
        container: {
          DEFAULT: "var(--color-container)",
          hover: "var(--color-container-hover)",
          inset: "var(--color-container-inset)",
          "inset-hover": "var(--color-container-inset-hover)",
        },
        primary: "var(--color-text-primary)",
        secondary: "var(--color-text-secondary)",
        subdued: "var(--color-text-subdued)",
        inverse: "var(--color-text-inverse)",
        divider: "var(--color-divider)",
        "border-primary": "var(--color-border-primary)",
        "border-secondary": "var(--color-border-secondary)",
        "border-subdued": "var(--color-border-subdued)",
        success: "var(--color-success)",
        destructive: "var(--color-destructive)",
        warning: "var(--color-warning)",
        info: "var(--color-info)",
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
