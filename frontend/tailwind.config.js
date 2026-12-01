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
