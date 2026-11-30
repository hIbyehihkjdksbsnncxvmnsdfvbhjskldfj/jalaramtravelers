/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706', // Primary amber/orange
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
          accent: '#d97706',
          accentHover: '#b45309',
          dark: '#0B1B2B',       // Hero dark navy
          darkNavy: '#0F1D30',   // Dark section navy
          cardDark: '#0F1D2F',   // Car card preview dark container
          slateDark: '#121E2E',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

