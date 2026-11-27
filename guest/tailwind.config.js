/** @type {import('tailwindcss').Config} */
// Headings: Avenir Next (Apple devices ship it); Jost is the free web fallback.
const HEADING = ['"Avenir Next"', 'Avenir', 'Jost', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'];
// Body / UI: the OS interface font (San Francisco, Segoe UI, Roboto…).
const SYSTEM = ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', '"Noto Sans"', 'sans-serif', '"Apple Color Emoji"', '"Segoe UI Emoji"'];
// phumdix.in guest — "Loktak at dusk" palette, Booking.com-style type (Avenir Next headings, system UI body).
// Token names follow the original Material-style scheme so existing markup
// keeps working; only the values (and fonts/radii/shadows) changed.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // White surfaces with cool slate neutrals (ui-ux-pro-max: Hotel/Hospitality)
        surface: '#FFFFFF',
        'surface-dim': '#E2E8F0',
        'surface-bright': '#FFFFFF',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F8FAFC',
        'surface-container': '#F1F5F9',
        'surface-container-high': '#E9EEF5',
        'surface-container-highest': '#E2E8F0',
        'surface-variant': '#EEF2F6',
        background: '#FFFFFF',
        'on-background': '#1A2324',

        // Ink
        'on-surface': '#1A2324',
        'on-surface-variant': '#475569',
        'inverse-surface': '#1B2A2E',
        'inverse-on-surface': '#F1F5F9',
        outline: '#64748B',
        'outline-variant': '#E2E8F0',

        // Lake (primary)
        primary: '#1F4E5A',
        'on-primary': '#FFFFFF',
        'primary-container': '#163C46',
        'on-primary-container': '#CFE3E4',
        'surface-tint': '#1F4E5A',
        'inverse-primary': '#9CC7CF',
        'primary-fixed': '#F6CFB5', // warm highlight used over dark imagery
        'primary-fixed-dim': '#EDB38F',
        'on-primary-fixed': '#3A1608',
        'on-primary-fixed-variant': '#7A3015',

        // Reed (secondary)
        secondary: '#5E7A4F',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#E3EBD6',
        'on-secondary-container': '#2F4227',
        'secondary-fixed': '#E3EBD6',
        'secondary-fixed-dim': '#C6D4B4',
        'on-secondary-fixed': '#1B2914',
        'on-secondary-fixed-variant': '#435A37',

        // Terracotta (tertiary / accent)
        tertiary: '#B5502A',
        'on-tertiary': '#FFFFFF',
        'tertiary-container': '#F6DDD0',
        'on-tertiary-container': '#6E2A10',
        'tertiary-fixed': '#F6DDD0',
        'tertiary-fixed-dim': '#EDB9A0',
        'on-tertiary-fixed': '#3A1608',
        'on-tertiary-fixed-variant': '#8A3A1B',
        accent: {
          DEFAULT: '#B5502A',
          hover: '#9C4321',
          soft: '#F6DDD0',
          ink: '#6E2A10',
        },

        error: '#B3261E',
        'on-error': '#FFFFFF',
        'error-container': '#F9DEDA',
        'on-error-container': '#7A1610',
      },
      fontFamily: {
        sans: SYSTEM,
        display: HEADING,
        'display-lg': HEADING,
        'display-lg-mobile': HEADING,
        'headline-md': HEADING,
        'body-lg': SYSTEM,
        'body-md': SYSTEM,
        'label-sm': SYSTEM,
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
      borderRadius: {
        sm: '0.5rem',
        DEFAULT: '0.75rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem',
        '2xl': '1.5rem',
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
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 12px 32px -12px rgba(15, 23, 42, 0.12)',
        soft: '0 1px 2px rgba(15, 23, 42, 0.05), 0 6px 20px -8px rgba(15, 23, 42, 0.14)',
        pill: '0 2px 4px rgba(15, 23, 42, 0.06), 0 18px 40px -12px rgba(15, 23, 42, 0.28)',
        sm: '0 1px 2px rgba(15, 23, 42, 0.06)',
        md: '0 4px 14px -4px rgba(15, 23, 42, 0.14)',
        lg: '0 18px 40px -14px rgba(15, 23, 42, 0.22)',
      },
    },
  },
  plugins: [],
};
