import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#1B2238',
        primary: '#1B2238',
        accent: '#C5A028',
        card: '#1f2742',
        border: '#313b5c',
      },
      backgroundImage: {
        'social-hub-glow':
          'radial-gradient(circle at 20% 15%, rgba(197,160,40,0.22), transparent 35%), radial-gradient(circle at 80% 10%, rgba(39,51,82,0.28), transparent 30%), linear-gradient(120deg, #1B2238 0%, #202947 45%, #161d31 100%)',
      },
      boxShadow: {
        glow: '0 0 24px rgba(197,160,40,0.35)',
        mint: '0 0 20px rgba(197,160,40,0.4)',
      },
      borderRadius: {
        xl: '1rem',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
