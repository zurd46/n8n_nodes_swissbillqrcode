import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // n8n Brand Colors
        'n8n': {
          'primary': '#ff6d5a',        // n8n Orange/Coral
          'primary-hover': '#ff5142',
          'primary-light': '#ff8a7a',
          'secondary': '#1f2937',
          'success': '#10b981',
          'warning': '#f59e0b',
          'error': '#ef4444',
          'info': '#3b82f6',
        },
        // Dark Mode Colors (n8n style)
        'dark': {
          'bg': '#0d0d0d',
          'bg-soft': '#1a1a1a',
          'bg-muted': '#262626',
          'bg-elevated': '#2d2d2d',
          'border': '#404040',
          'border-light': '#525252',
          'text': '#ffffff',
          'text-muted': '#a3a3a3',
          'text-soft': '#737373',
        },
        // Light Mode
        'light': {
          'bg': '#ffffff',
          'bg-soft': '#f9fafb',
          'bg-muted': '#f3f4f6',
          'border': '#e5e7eb',
          'text': '#111827',
          'text-muted': '#6b7280',
        }
      },
    },
  },
  plugins: [],
};

export default config;
