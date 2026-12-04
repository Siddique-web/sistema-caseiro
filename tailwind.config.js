/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#effaf3',
          100: '#d8f3e1',
          200: '#b3e6c6',
          300: '#82d3a2',
          400: '#4fba7c',
          500: '#2c9c5f',
          600: '#1f7d4b',
          700: '#1a643e',
          800: '#175034',
          900: '#14412c',
        },
      },
    },
  },
  plugins: [],
};
