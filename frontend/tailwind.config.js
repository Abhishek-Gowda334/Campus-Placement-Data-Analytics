/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#eef2f8",
          100: "#d6e0f0",
          700: "#1a335c",
          800: "#122645",
          900: "#0b1930",
          950: "#071121",
        },
        brand: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(11, 25, 48, 0.06), 0 1px 2px -1px rgba(11, 25, 48, 0.04)",
        "card-hover":
          "0 10px 25px -5px rgba(11, 25, 48, 0.08), 0 4px 10px -4px rgba(37, 99, 235, 0.08)",
      },
    },
  },
  plugins: [],
};
