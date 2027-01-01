/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: "var(--bg-app)",
        surface: "var(--bg-surface)",
        "surface-hover": "var(--bg-card-hover)",
        "surface-card": "var(--bg-card)",
        "surface-card-hover": "var(--bg-card-hover)",
        border: "var(--border-subtle)",
        "border-glow": "var(--border-glow)",
        foreground: "var(--text-primary)",
        muted: "var(--text-secondary)",
        "muted-foreground": "var(--text-muted)",
        primary: {
          DEFAULT: "var(--color-primary)",
          foreground: "var(--color-primary-fg)",
          hover: "var(--color-primary-hover)",
          light: "var(--color-primary-light)",
          glow: "var(--color-primary-glow)"
        },
        success: {
          DEFAULT: "#01ffa6",
          light: "#34d399",
          glow: "rgba(1, 255, 166, 0.2)"
        },
        danger: {
          DEFAULT: "#f43f5e",
          light: "#fb7185",
          glow: "rgba(244, 63, 94, 0.2)"
        },
        warning: {
          DEFAULT: "#ffc000",
          light: "#fcd34d",
          glow: "rgba(255, 192, 0, 0.16)"
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Arial', 'Helvetica', 'sans-serif']
      },
      boxShadow: {
        'glow-primary': '0 0 28px rgba(1, 255, 166, 0.28)',
        'glow-success': '0 0 24px rgba(1, 255, 166, 0.22)',
        'glow-danger': '0 0 24px rgba(244, 63, 94, 0.22)'
      }
    },
  },
  plugins: [],
}
