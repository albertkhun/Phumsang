/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // StayLoktak design system - deep teal lake palette + amber accent.
        lake: {
          50: '#eefbfa',
          100: '#d3f5f0',
          200: '#a3faef',
          300: '#80d5cb',
          400: '#4fdbc8',
          500: '#14b8a6',
          600: '#0f766e',
          700: '#0d5f59',
          800: '#0a4b46',
          900: '#083c38',
        },
        accent: {
          50: '#fffbeb',
          100: '#fef3c7',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        closed: {
          50: '#f3f0ff',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
        sand: {
          50: '#f8fafc',
          100: '#eff4ff',
          200: '#e5eeff',
          300: '#dce9ff',
        },
        ink: {
          900: '#0b1c30',
          700: '#213145',
          500: '#3e4947',
          300: '#6e7977',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl2: '1rem',
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(15, 118, 110, 0.08)',
        lift: '0 12px 32px -8px rgba(15, 118, 110, 0.18)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
