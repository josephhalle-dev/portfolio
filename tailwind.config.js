/** Config Tailwind du portfolio : régénérer assets/site.css après chaque changement de classes (voir README). */
module.exports = {
  content: ['./index.html'],
  theme: {
    extend: {
      colors: { ink: 'var(--ink)', muted: 'var(--muted)', line: 'var(--line)', accent: 'var(--accent)', danger: 'var(--danger)' },
      fontFamily: { sans: ['"Host Grotesk"', 'system-ui', 'sans-serif'], mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'] },
      maxWidth: { page: '80rem' },
    },
  },
};
