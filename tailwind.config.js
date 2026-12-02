/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.tsx'],
  // Every utility is scoped under .rpg, and preflight is off, so Tailwind
  // cannot restyle the existing admin and topic pages.
  important: '.rpg',
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        panel: 'var(--panel)',
        slot: 'var(--slot)',
        line: 'var(--line)',
        accent: 'var(--accent)',
        ink: 'var(--text)',
        muted: 'var(--muted)',
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
