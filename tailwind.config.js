/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        salad: {
          50: '#f2fbf4',
          100: '#e1f7e6',
          200: '#c4eed0',
          300: '#96e0a9',
          400: '#61cb7d',
          500: '#38af58',
          600: '#298e44',
          700: '#237038',
          800: '#205930',
          900: '#1c492a',
        },
      },
    },
  },
  plugins: [],
}
