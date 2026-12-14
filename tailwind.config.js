/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        tile: 'var(--bg-tile)',
        muted: {
          DEFAULT: 'var(--bg-muted)',
          foreground: 'var(--fg-muted)',
        },
        elevated: 'var(--bg-elevated)',
        foreground: 'var(--fg-primary)',
        secondary: {
          DEFAULT: 'var(--bg-muted)',
          foreground: 'var(--fg-secondary)',
        },
        border: {
          DEFAULT: 'var(--border-default)',
          strong: 'var(--border-strong)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--primary-fg)',
        },
        sage: {
          DEFAULT: 'var(--sage)',
          foreground: 'var(--sage-fg)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--accent-fg)',
        },
        success: {
          DEFAULT: 'var(--semantic-success)',
          bg: 'var(--semantic-success-bg)',
        },
        warning: {
          DEFAULT: 'var(--semantic-warning)',
          bg: 'var(--semantic-warning-bg)',
        },
        danger: {
          DEFAULT: 'var(--semantic-danger)',
          bg: 'var(--semantic-danger-bg)',
        },
        info: {
          DEFAULT: 'var(--semantic-info)',
          bg: 'var(--semantic-info-bg)',
        },
        neutral: {
          DEFAULT: 'var(--semantic-neutral)',
          bg: 'var(--semantic-neutral-bg)',
        },
      },
      fontFamily: {
        sans: [
          '"Be Vietnam Pro"',
          '"Plus Jakarta Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        floating: 'var(--shadow-floating)',
        modal: 'var(--shadow-modal)',
      },
    },
  },
  plugins: [],
};
