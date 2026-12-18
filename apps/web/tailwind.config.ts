import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        blood: {
          DEFAULT: '#D92332',
          hover: '#B91C28',
          light: '#FDF2F3',
        },
        navy: {
          DEFAULT: '#172033',
          soft: '#25324D',
        },
        surface: {
          base: '#FFFFFF',
          muted: '#F6F7F9',
          border: '#E5E7EB',
        },
      },
    },
  },
  plugins: [],
};

export default config;
