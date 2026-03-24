export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#3b82f6',
        priority: {
          low: '#9ca3af', // Gray
          medium: '#3b82f6', // Blue
          high: '#f97316', // Orange
          critical: '#ef4444', // Red
        }
      }
    },
  },
  plugins: [],
}
