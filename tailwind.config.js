/** @type {import('tailwindcss').Config} */

// Neutral gray ladder — matches the Sure design system exactly.
const gray = {
  25: "#FAFAFA",
  50: "#F7F7F7",
  100: "#F0F0F0",
  200: "#E7E7E7",
  300: "#CFCFCF",
  400: "#9E9E9E",
  500: "#737373",
  600: "#5C5C5C",
  700: "#363636",
  800: "#242424",
  900: "#171717",
};

// Alpha ladders resolve to theme-baked rgba values, so `border-alpha-white-200`
// and `bg-alpha-black-700` compose over any surface for consistent layering.
const alphaBlack = {
  25: "var(--color-alpha-black-25)",
  50: "var(--color-alpha-black-50)",
  100: "var(--color-alpha-black-100)",
  200: "var(--color-alpha-black-200)",
  300: "var(--color-alpha-black-300)",
  400: "var(--color-alpha-black-400)",
  500: "var(--color-alpha-black-500)",
  600: "var(--color-alpha-black-600)",
  700: "var(--color-alpha-black-700)",
  800: "var(--color-alpha-black-800)",
  900: "var(--color-alpha-black-900)",
};
const alphaWhite = {
  25: "var(--color-alpha-white-25)",
  50: "var(--color-alpha-white-50)",
  100: "var(--color-alpha-white-100)",
  200: "var(--color-alpha-white-200)",
  300: "var(--color-alpha-white-300)",
  400: "var(--color-alpha-white-400)",
  500: "var(--color-alpha-white-500)",
  600: "var(--color-alpha-white-600)",
  700: "var(--color-alpha-white-700)",
  800: "var(--color-alpha-white-800)",
  900: "var(--color-alpha-white-900)",
};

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
        gray,
        "alpha-black": alphaBlack,
        "alpha-white": alphaWhite,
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
        divider: "var(--color-divider)",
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
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        "border-xs": "var(--shadow-border-xs)",
        "border-sm": "var(--shadow-border-sm)",
        "border-md": "var(--shadow-border-md)",
        "border-lg": "var(--shadow-border-lg)",
        "border-xl": "var(--shadow-border-xl)",
      },
      fontSize: {
        // Tuned for comfortable long-session reading (~1px larger than ultra-dense
        // defaults while keeping tables, badges, and sidebars crisp).
        micro: ["11px", { lineHeight: "15px" }],   // caps labels, badges, pills
        mini: ["12px", { lineHeight: "17px" }],    // secondary meta text
        caption: ["13px", { lineHeight: "18px" }], // dense table cells
        bodySm: ["14px", { lineHeight: "20px" }],  // comfortable body
        figure: ["24px", { lineHeight: "1.15" }],  // KPI money figures
        display: ["32px", { lineHeight: "1.1" }],  // hero money figures
      },
      borderRadius: {
        md: "8px",
        lg: "10px",
        xl: "12px",
        // Remap the larger steps downward so legacy `rounded-2xl`/`3xl` become
        // precise instead of bubbly. Cards land at 12px, sheets at 16px.
        "2xl": "12px",
        "3xl": "16px",
      },
    },
  },
  plugins: [],
};
