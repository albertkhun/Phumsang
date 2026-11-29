/** @type {import('tailwindcss').Config} */
// Type (Google Fonts, loaded in index.html):
//   Outfit            → the wordmark and big display titles (hero, page titles)
//   Sora              → headings (section and card titles, h1–h3)
//   Plus Jakarta Sans → body and UI text
const FALLBACK = ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'];
const BRAND = ['Outfit', ...FALLBACK];
const HEADING = ['Sora', ...FALLBACK];
const BODY = ['"Plus Jakarta Sans"', ...FALLBACK, '"Apple Color Emoji"', '"Segoe UI Emoji"'];
// phumdix.in guest — YumVR brand system (github.com/albertkhun/Yum): saffron
// orange #E85D04 on gray-50, Tailwind grays, 12/16/18/24px radii.
// Token names follow the original Material-style scheme so existing markup
// keeps working; only the values (and fonts/radii/shadows) changed.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // YumVR brand (albertkhun/Yum frontend/tailwind.config.js)
        brand: { DEFAULT: '#E85D04', light: '#FB923C', dark: '#C2410C' },
        'orange-brand': {
          50: '#FFF7ED', 100: '#FFEDD5', 200: '#FED7AA', 300: '#FDBA74',
          400: '#FB923C', 500: '#F97316', 600: '#EA6C0A', 700: '#C2410C',
          800: '#9A3412', 900: '#7C2D12',
        },

        // Surfaces: YumVR's gray-50 page with white cards
        surface: '#FFFFFF',
        'surface-dim': '#E5E7EB',
        'surface-bright': '#FFFFFF',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F9FAFB',
        'surface-container': '#F3F4F6',
        'surface-container-high': '#E5E7EB',
        'surface-container-highest': '#D1D5DB',
        'surface-variant': '#F3F4F6',
        background: '#F9FAFB',
        'on-background': '#1F2937',

        // Ink (Tailwind grays, as YumVR)
        'on-surface': '#111827',
        'on-surface-variant': '#4B5563',
        'inverse-surface': '#111827',
        'inverse-on-surface': '#D1D5DB',
        outline: '#9CA3AF',
        'outline-variant': '#E5E7EB',

        // Brand orange (primary)
        primary: '#E85D04',
        'on-primary': '#FFFFFF',
        'primary-container': '#C2410C',
        'on-primary-container': '#FFF7ED',
        'surface-tint': '#E85D04',
        'inverse-primary': '#FDBA74',
        'primary-fixed': '#FB923C', // warm highlight used over dark imagery
        'primary-fixed-dim': '#F59E0B',
        'on-primary-fixed': '#431407',
        'on-primary-fixed-variant': '#9A3412',

        // Status green (secondary) — YumVR badge-green
        secondary: '#15803D',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#DCFCE7',
        'on-secondary-container': '#166534',
        'secondary-fixed': '#DCFCE7',
        'secondary-fixed-dim': '#BBF7D0',
        'on-secondary-fixed': '#14532D',
        'on-secondary-fixed-variant': '#166534',

        // Accent text/icons and soft tags — brand orange, YumVR facility tag
        tertiary: '#E85D04',
        'on-tertiary': '#FFFFFF',
        'tertiary-container': '#FEF3E2',
        'on-tertiary-container': '#92400E',
        'tertiary-fixed': '#FEF3E2',
        'tertiary-fixed-dim': '#FED7AA',
        'on-tertiary-fixed': '#431407',
        'on-tertiary-fixed-variant': '#9A3412',
        accent: {
          DEFAULT: '#E85D04',
          hover: '#C2410C',
          soft: '#FFF7ED',
          ink: '#9A3412',
        },

        error: '#B3261E',
        'on-error': '#FFFFFF',
        'error-container': '#F9DEDA',
        'on-error-container': '#7A1610',
      },
      fontFamily: {
        sans: BODY,
        brand: BRAND,
        display: HEADING,
        'display-lg': BRAND,
        'display-lg-mobile': BRAND,
        'headline-md': HEADING,
        'body-lg': BODY,
        'body-md': BODY,
        'label-sm': BODY,
      },
      fontSize: {
        'display-lg': ['56px', { lineHeight: '1.08', letterSpacing: '-0.025em', fontWeight: '700' }],
        'display-lg-mobile': ['34px', { lineHeight: '1.12', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '1.18', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-md': ['24px', { lineHeight: '1.25', letterSpacing: '-0.015em', fontWeight: '700' }],
        'body-lg': ['18px', { lineHeight: '1.6', fontWeight: '400' }],
        'body-md': ['16px', { lineHeight: '1.55', fontWeight: '400' }],
        'label-sm': ['12px', { lineHeight: '1', letterSpacing: '0.06em', fontWeight: '700' }],
      },
      // YumVR equivalents: sm = rounded-lg 8, DEFAULT/md = rounded-xl 12
      // (buttons, inputs), lg = listing card 18, 2xl = .card 16, xl/3xl = 24.
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '12px',
        lg: '18px',
        xl: '24px',
        '2xl': '16px',
        '3xl': '24px',
        full: '9999px',
      },
      spacing: {
        base: '8px',
        'container-max': '1200px',
        gutter: '24px',
        'margin-mobile': '20px',
        'section-padding': '96px',
      },
      maxWidth: {
        'container-max': '1200px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05)', // shadow-sm
        soft: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)', // shadow-md
        lift: '0 12px 40px rgba(0, 0, 0, 0.10)', // listing card hover
        brand: '0 2px 8px rgba(232, 93, 4, 0.18)', // logo mark
        'brand-hover': '0 4px 16px rgba(232, 93, 4, 0.35)',
        pill: '0 2px 4px rgba(0, 0, 0, 0.06), 0 18px 40px -12px rgba(0, 0, 0, 0.25)',
      },
    },
  },
  plugins: [],
};
