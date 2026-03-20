/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          900: '#0d0f12',
          800: '#141720',
          700: '#1c2030',
          600: '#252a3a',
          500: '#2e3448',
        },
        accent: {
          DEFAULT: '#5b8ef0',
          hover: '#7aa3f5',
          dim: '#3a6ad4',
        },
        muted: '#7a849e',
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
