import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1c1b1a',
        paper: '#faf9f7',
        accent: '#2f5d50',
        accentSoft: '#e4efe9',
        warn: '#b3541e',
        danger: '#a8342a',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        body: ['"Inter"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
