/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // PhumdhiX Owner Portal design system - matches the reference design
        // (owner_portal.zip) and the Guest App's Material-3-derived teal
        // palette. Semantic token names (lake/sand/ink/accent/closed) are
        // kept so existing component classNames don't need to change.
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
        accent: {
          50: '#fff6e5',
          100: '#ffe9c2',
          400: '#f0a100',
          500: '#f0a100',
          600: '#c98600',
        },
        closed: {
          50: '#eceeee',
          400: '#9aa5a1',
          500: '#707975',
          600: '#5b625f',
        },
        sand: {
          50: '#f8fafa',
          100: '#f2f4f4',
          200: '#eceeee',
          300: '#e6e8e9',
        },
        ink: {
          900: '#191c1d',
          700: '#3f4945',
          500: '#707975',
          300: '#bfc9c4',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl2: '1.5rem',
      },
      boxShadow: {
        soft: '0px 10px 15px -3px rgba(0, 77, 64, 0.05)',
        lift: '0 12px 32px -8px rgba(0, 77, 64, 0.18)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
