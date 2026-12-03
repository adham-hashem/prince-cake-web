/** @type {import('tailwindcss').Config} */
export default {
  content: {
    relative: true,
    files: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  },
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'Segoe UI', 'Tahoma', 'system-ui', 'sans-serif'],
      },
      colors: {
        // The default purple/pink/gray palettes are remapped to the storefront brand so every
        // page that uses them (cart, checkout, login, orders, admin...) matches the home page.
        purple: {
          50: '#faf5fb', 100: '#f3e6f7', 200: '#e8d4ef', 300: '#c9abd3', 400: '#a37bb2',
          500: '#7c518d', 600: '#633275', 700: '#522365', 800: '#3d1a4b', 900: '#30163e', 950: '#291334',
        },
        pink: {
          50: '#fdf6ee', 100: '#faecdf', 200: '#f6dcc0', 300: '#f2c797', 400: '#eaa95c',
          500: '#d9954a', 600: '#b9742f', 700: '#915823', 800: '#6f431c', 900: '#4f3016', 950: '#2e1b0c',
        },
        gray: {
          50: '#fbf8f5', 100: '#f4eff0', 200: '#e8dfe3', 300: '#d6cbd1', 400: '#a899ae',
          500: '#7d6a85', 600: '#625069', 700: '#4a3a52', 800: '#34253c', 900: '#231529', 950: '#170c1c',
        },
        plum: {
          50: '#faf5fb',
          100: '#f3e6f7',
          200: '#e8d4ef',
          300: '#c9abd3',
          500: '#7c518d',
          700: '#522365',
          800: '#3d1a4b',
          900: '#30163e',
          950: '#291334',
        },
        cream: '#fdf9f5',
        gold: { DEFAULT: '#ffd199', light: '#ffdfb8', dark: '#c98b3c' },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(48,22,62,.04), 0 8px 24px -12px rgba(48,22,62,.18)',
        lift: '0 2px 4px rgba(48,22,62,.06), 0 18px 40px -16px rgba(48,22,62,.32)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .5s cubic-bezier(.2,.7,.2,1) both',
      },
    },
  },
  plugins: [],
};
