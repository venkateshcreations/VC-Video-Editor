/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        panel: 'rgb(var(--c-panel) / <alpha-value>)',
        elev: 'rgb(var(--c-elev) / <alpha-value>)',
        hover: 'rgb(var(--c-hover) / <alpha-value>)',
        active: 'rgb(var(--c-active) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        line2: 'rgb(var(--c-line2) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        faint: 'rgb(var(--c-faint) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        accent2: 'rgb(var(--c-accent2) / <alpha-value>)',
        accent3: 'rgb(var(--c-accent3) / <alpha-value>)',
        teal: 'rgb(var(--c-teal) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        warn: 'rgb(var(--c-warn) / <alpha-value>)',
        ok: 'rgb(var(--c-ok) / <alpha-value>)',
        video: 'rgb(var(--c-video) / <alpha-value>)',
        image: 'rgb(var(--c-image) / <alpha-value>)',
        textc: 'rgb(var(--c-text) / <alpha-value>)',
        audio: 'rgb(var(--c-audio) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Segoe UI Variable Text"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        display: ['"Segoe UI Variable Display"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"Cascadia Mono"', 'Consolas', '"Courier New"', 'monospace'],
      },
      boxShadow: {
        pop: '0 18px 50px -12px rgba(0,0,0,0.65), 0 0 0 1px rgb(var(--c-line) / 1)',
        panel: '0 8px 28px -10px rgba(0,0,0,0.45)',
        glow: '0 0 0 1px rgb(var(--c-accent) / 0.55), 0 6px 22px -6px rgb(var(--c-accent) / 0.55)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        popIn: {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        slideIn: { from: { opacity: '0', transform: 'translateX(14px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
        shimmer: { '0%': { backgroundPosition: '-460px 0' }, '100%': { backgroundPosition: '460px 0' } },
      },
      animation: {
        fadeIn: 'fadeIn 160ms ease-out both',
        popIn: 'popIn 180ms cubic-bezier(0.2,0.8,0.2,1) both',
        slideIn: 'slideIn 200ms cubic-bezier(0.2,0.8,0.2,1) both',
      },
    },
  },
  plugins: [],
};
