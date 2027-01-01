/** @type {import('tailwindcss').Config} */
// Type (Google Fonts, loaded in index.html):
//   Outfit            → the wordmark and big display titles (hero, page titles)
//   Sora              → headings (section and card titles, h1–h3)
//   Plus Jakarta Sans → body and UI text
const FALLBACK = ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'];
const BRAND = ['Outfit', ...FALLBACK];
const HEADING = ['Sora', ...FALLBACK];
const BODY = ['"Plus Jakarta Sans"', ...FALLBACK, '"Apple Color Emoji"', '"Segoe UI Emoji"'];
// phumsang.in guest — YumVR brand system (github.com/albertkhun/Yum): red
// #D71A27 on gray-50, Tailwind grays, 12/16/18/24px radii.
// Token names follow the original Material-style scheme so existing markup
// keeps working; only the values (and fonts/radii/shadows) changed.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // YumVR brand (albertkhun/Yum frontend/tailwind.config.js)
        brand: { DEFAULT: '#D71A27', light: '#FF6B6B', dark: '#A8121C' },
        // Button fill; hover uses brand red (#D71A27)
        btn: '#E8212E',
        // Tailwind's `orange-*` classes resolve to the red scale
        orange: {
          50: '#FFF0F0', 100: '#FFE0E0', 200: '#FFC2C2', 300: '#FF9999',
          400: '#FF6B6B', 500: '#D71A27', 600: '#BF1621', 700: '#A8121C',
          800: '#8A0F17', 900: '#6B0B12',
        },
        'orange-brand': {
          50: '#FFF0F0', 100: '#FFE0E0', 200: '#FFC2C2', 300: '#FF9999',
          400: '#FF6B6B', 500: '#D71A27', 600: '#BF1621', 700: '#A8121C',
          800: '#8A0F17', 900: '#6B0B12',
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

        // Brand red (primary)
        primary: '#D71A27',
        'on-primary': '#FFFFFF',
        'primary-container': '#A8121C',
        'on-primary-container': '#FFF0F0',
        'surface-tint': '#D71A27',
        'inverse-primary': '#FF9999',
        'primary-fixed': '#FF6B6B', // warm highlight used over dark imagery
        'primary-fixed-dim': '#FF5252',
        'on-primary-fixed': '#4A0000',
        'on-primary-fixed-variant': '#8A0F17',

        // Status green (secondary) — YumVR badge-green
        secondary: '#15803D',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#DCFCE7',
        'on-secondary-container': '#166534',
        'secondary-fixed': '#DCFCE7',
        'secondary-fixed-dim': '#BBF7D0',
        'on-secondary-fixed': '#14532D',
        'on-secondary-fixed-variant': '#166534',

        // Accent text/icons and soft tags — brand red, YumVR facility tag
        tertiary: '#D71A27',
        'on-tertiary': '#FFFFFF',
        'tertiary-container': '#FFF0F0',
        'on-tertiary-container': '#8A0F17',
        'tertiary-fixed': '#FFF0F0',
        'tertiary-fixed-dim': '#FFC2C2',
        'on-tertiary-fixed': '#4A0000',
        'on-tertiary-fixed-variant': '#8A0F17',
        // Numbered shades: "needs attention" / pending states (yellow badge),
        // kept apart from the brand red. Named keys: brand-red accent.
        accent: {
          DEFAULT: '#D71A27',
          hover: '#A8121C',
          soft: '#FFF0F0',
          ink: '#8A0F17',
          50: '#FEFCE8',
          100: '#FEF9C3',
          400: '#EAB308',
          500: '#EAB308',
          600: '#A16207',
        },

        // Owner-portal tokens used throughout owner/src markup.
        // lake = brand accent (primary action, selection, links; 500 fills
        // booked slots), now on the red scale.
        lake: {
          50: '#FFF0F0', 100: '#FFE0E0', 200: '#FFC2C2', 300: '#FF9999',
          400: '#FF6B6B', 500: '#D71A27', 600: '#BF1621', 700: '#A8121C',
          800: '#D71A27', 900: '#6B0B12',
        },
        closed: { 50: '#F3F4F6', 400: '#9CA3AF', 500: '#6B7280', 600: '#4B5563' },
        // Surfaces: Tailwind grays, gray-50 page.
        sand: { 50: '#F9FAFB', 100: '#F3F4F6', 200: '#E5E7EB', 300: '#D1D5DB' },
        // Text roles: 900 primary, 700 secondary, 500 muted.
        ink: { 900: '#111827', 700: '#374151', 500: '#6B7280', 300: '#D1D5DB' },
        // Good news: confirmed, paid, saved. Never the brand red, which reads as a warning here.
        good: '#15803D',
        // Outline of anything you type in or pick (3.3:1 on white).
        field: '#858D99',
        // Hairline: primary text at 8%.
        line: 'rgb(17 24 39 / 0.08)',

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
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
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
        brand: '0 2px 8px rgba(215, 26, 39, 0.18)', // logo mark
        'brand-hover': '0 4px 16px rgba(215, 26, 39, 0.35)',
        pill: '0 2px 4px rgba(0, 0, 0, 0.06), 0 18px 40px -12px rgba(0, 0, 0, 0.25)',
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
  // `touch:` applies where the main pointer is a finger, so mouse users keep
  // the compact sizes.
  plugins: [({ addVariant }) => addVariant('touch', '@media (pointer: coarse)')],
};