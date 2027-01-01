/** @type {import('tailwindcss').Config} */
// Admin portal design tokens.
//
// A light grey page with white cards on it. Phumsang's green marks the main
// action, links and where you are. Red means "needs attention" or "destroys
// something" and amber means "waiting"; neither is used for ordinary buttons.
//
// Text is the device's own font: San Francisco, Segoe UI or Roboto.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // Touch screens fake a hover on tap, so hover styles are for a real pointer.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        page: '#F4F5F4',
        // Logo green. 700 = main action and links, 100 = where you are.
        lake: { 50: '#EAF2EF', 100: '#D3E3DD', 200: '#9FC0B4', 600: '#08795A', 700: '#0A5A44', 800: '#004532', 900: '#003828' },
        // Text: 900 main, 700 supporting, 500 labels and hints, 400 control borders, 300 disabled.
        ink: { 900: '#14201C', 700: '#3C4744', 500: '#5F6B68', 400: '#7F8B87', 300: '#B4BFBB' },
        // Quiet fills: hover, disabled, placeholder.
        wash: { 50: '#F6F8F7', 100: '#EDF1EF', 200: '#E0E6E3' },
        line: '#E1E7E4',
        // States. Text colours pass 4.5:1 on white, on the page and on their own wash.
        ok: { DEFAULT: '#176B45', wash: '#E6F2EB' },
        warn: { DEFAULT: '#8A5300', wash: '#FBF0DA' },
        bad: { DEFAULT: '#B4161F', dark: '#8F1018', wash: '#FBE9E8' },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      // In rem, so the browser's text size setting works. Big text is set
      // tighter, small text a touch looser. sm and base are larger on phones.
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.005em' }],
        sm: ['var(--fs-sm)', 'var(--lh-sm)'],
        base: ['var(--fs-base)', { lineHeight: 'var(--lh-base)', letterSpacing: '-0.005em' }],
        lg: ['1.0625rem', { lineHeight: '1.5rem', letterSpacing: '-0.01em' }],
        xl: ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.015em' }],
        '2xl': ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.02em' }],
      },
      borderRadius: { sm: '6px', DEFAULT: '10px', md: '10px', lg: '12px', xl: '16px', '2xl': '20px' },
      boxShadow: {
        // A card resting on the page: a hairline and the faintest lift.
        card: '0 0 0 1px rgb(20 32 28 / 0.05), 0 1px 2px rgb(20 32 28 / 0.04)',
        knob: '0 1px 2px rgb(20 32 28 / 0.16), 0 0 0 0.5px rgb(20 32 28 / 0.06)',
        // Layers above the page. Bigger layers cast deeper shadows.
        float: '0 0 0 1px rgb(20 32 28 / 0.06), 0 2px 6px rgb(20 32 28 / 0.08), 0 12px 32px rgb(20 32 28 / 0.16)',
        sheet: '0 0 48px rgb(20 32 28 / 0.22)',
      },
      transitionTimingFunction: { out: 'var(--ease-out)', 'in-out': 'var(--ease-in-out)', drawer: 'var(--ease-drawer)' },
    },
  },
  plugins: [],
};
