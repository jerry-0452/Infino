/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // Note: Most of the theme is now defined in src/index.css using Tailwind v4 CSS variables
    extend: {},
  },
  plugins: [],
}
