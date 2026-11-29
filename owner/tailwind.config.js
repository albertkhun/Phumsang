/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // YumVR brand system (github.com/albertkhun/Yum). Token names are kept
      // so existing markup follows; only the values changed.
      colors: {
        brand: { DEFAULT: '#e85d04', light: '#fb923c', dark: '#c2410c' },
        // Brand orange (was lake teal). lake-800 is the one accent in the
        // chrome (primary action, selection, links); lake-500 fills booked
        // slots in the calendar and the dashboard strip.
        lake: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea6c0a',
          700: '#c2410c',
          800: '#e85d04',
          900: '#7c2d12',
        },
        // "Needs attention" and pending states: YumVR's yellow badge, kept
        // apart from the brand orange.
        accent: {
          50: '#fefce8',
          100: '#fef9c3',
          400: '#eab308',
          500: '#eab308',
          600: '#a16207',
        },
        closed: {
          50: '#f3f4f6',
          400: '#9ca3af',
          500: '#6b7280',
          600: '#4b5563',
        },
        // Surfaces: Tailwind grays, gray-50 page.
        sand: {
          50: '#f9fafb',
          100: '#f3f4f6',
          200: '#e5e7eb',
          300: '#d1d5db',
        },
        // Text roles: 900 primary, 700 secondary, 500 muted.
        ink: {
          900: '#111827',
          700: '#374151',
          500: '#6b7280',
          300: '#d1d5db',
        },
        // Hairline: primary text at 8%.
        line: 'rgb(17 24 39 / 0.08)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Sora', 'system-ui', 'sans-serif'],
        brand: ['Outfit', 'Sora', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      // YumVR radii: buttons and inputs 12px (rounded-lg), cards 16px (rounded-xl).
      borderRadius: {
        lg: '12px',
        xl: '16px',
        xl2: '1rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(0, 0, 0, 0.05)',
        lift: '0 12px 40px rgba(0, 0, 0, 0.10)',
        brand: '0 2px 8px rgba(232, 93, 4, 0.18)',
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)',
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        DEFAULT: '150ms',
      },
      keyframes: {
        rise: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fade: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        rise: 'rise 300ms cubic-bezier(0.22, 1, 0.36, 1) both',
        fade: 'fade 200ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
