/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // PhumdhiX lake teal. lake-800 is the one accent in the chrome
        // (primary action, selection); lake-500 fills booked slots in the
        // calendar and the dashboard strip.
        lake: {
          50: '#eefbfa',
          100: '#d3f5f0',
          200: '#94d3c1',
          300: '#66d9cc',
          400: '#29695b',
          500: '#006a62',
          600: '#005049',
          700: '#004d40',
          800: '#00342b',
          900: '#001f19',
        },
        // Amber: "needs attention" and pending states only.
        accent: {
          50: '#fff6e5',
          100: '#ffe9c2',
          400: '#f0a100',
          500: '#f0a100',
          600: '#8a5a00',
        },
        closed: {
          50: '#eceeee',
          400: '#9aa5a1',
          500: '#707975',
          600: '#5b625f',
        },
        // Neutral ramp with a faint green tint, shared by every surface.
        sand: {
          50: '#f8fafa',
          100: '#f2f4f4',
          200: '#eceeee',
          300: '#e6e8e9',
        },
        // Text roles: 900 primary, 700 secondary, 500 muted.
        ink: {
          900: '#191c1d',
          700: '#3f4945',
          500: '#6b7471',
          300: '#bfc9c4',
        },
        // Hairline: primary text at 8%.
        line: 'rgb(25 28 29 / 0.08)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        xl2: '1rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(0, 0, 0, 0.05)',
        lift: '0 8px 24px rgba(0, 0, 0, 0.08)',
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
