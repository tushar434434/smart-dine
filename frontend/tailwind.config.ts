import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // SmartDine Signature Palette: Brown, Cream & Baby Blue
        espresso: {
          900: '#3E2723', // Primary headings, deep surfaces
          800: '#4E342E',
          700: '#5D4037', // Secondary dark accents
          500: '#8D6E63', // Muted mocha body text
          300: '#BCAAA4',
        },
        cream: {
          50: '#FFFDF9',  // Elevated card surfaces
          100: '#FAF6F0', // Main canvas background
          200: '#F3ECE1', // Soft linen panels
          300: '#E6DAC8', // Subtle warm sand borders
        },
        babyblue: {
          50: '#F0F9FE',  // Ice highlight
          100: '#E1F3FC', // Soft pill badge background
          300: '#A7D8F0', // Hover tint
          400: '#89CFF0', // Classic Baby Blue primary accent
          600: '#5BAED6', // Deep Baby Blue (WCAG AA interactive)
          700: '#3B8EB8', // Pressed/active focus state
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      transitionDuration: {
        fast: '120ms',
        normal: '200ms',
        smooth: '280ms',
        emphasis: '350ms',
      },
      transitionTimingFunction: {
        'ease-out-snappy': 'cubic-bezier(0.22, 1, 0.36, 1)',
        'ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
