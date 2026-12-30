/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#07090f', 900: '#0b0f19', 850: '#0f1422', 800: '#131a2b', 700: '#1b2438', 600: '#26324b', 500: '#3a4866' },
        loot: { DEFAULT: '#22e39a', dim: '#16a56f', glow: '#5effc1' },
        warn: { DEFAULT: '#ffb020', dim: '#b77a0c' },
        danger: { DEFAULT: '#ff3b5c', dim: '#b3203b' },
        steel: { 100: '#e8edf7', 300: '#a9b4cc', 400: '#7f8ba6', 500: '#5d6984' },
      },
      fontFamily: {
        display: ['"Chakra Petch"', 'Rajdhani', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        heist: ['"Barlow Condensed"', '"Chakra Petch"', 'Impact', 'sans-serif'],
        comic: ['Bangers', 'Impact', '"Arial Black"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(34,227,154,.35), 0 0 24px rgba(34,227,154,.25)',
        panel: '0 10px 40px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.04)',
      },
      keyframes: {
        pulseRed: { '0%,100%': { opacity: '0.15' }, '50%': { opacity: '0.55' } },
        rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        scan: { from: { transform: 'translateY(-100%)' }, to: { transform: 'translateY(100%)' } },
        shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
        pop: { '0%': { transform: 'scale(.6)', opacity: '0' }, '60%': { transform: 'scale(1.08)', opacity: '1' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        pulseRed: 'pulseRed 1.1s ease-in-out infinite',
        rise: 'rise .35s ease-out both',
        scan: 'scan 6s linear infinite',
        shimmer: 'shimmer 3s linear infinite',
        pop: 'pop .45s cubic-bezier(.2,.9,.3,1.2) both',
      },
    },
  },
  plugins: [],
};
