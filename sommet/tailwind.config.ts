import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        sans: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      colors: {
        sommet: {
          blue: '#2F4BE0',
          navy: '#151A2D',
          indigo: '#1E2952',
          bg: '#F7F8FC',
          card: '#FFFFFF',
          border: '#E2E6F3',
          amber: '#D97706',
          emerald: '#059669',
          rose: '#E11D48',
        },
      },
    },
  },
  plugins: [],
};

export default config;
