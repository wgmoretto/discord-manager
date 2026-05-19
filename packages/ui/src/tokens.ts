/**
 * Design tokens shared by apps/web and (later) plugin UI surfaces.
 * Stays string-only so Tailwind config + CSS-in-JS can both consume it.
 * Designer owns the final palette in WGM-13 deliverables.
 */
export const tokens = {
  color: {
    brand: {
      50: '#eef2ff',
      500: '#6366f1',
      900: '#1e1b4b',
    },
    discord: {
      blurple: '#5865f2',
      green: '#57f287',
      red: '#ed4245',
    },
    bg: {
      app: '#0b0b12',
      surface: '#16161f',
    },
  },
  radius: {
    sm: '0.375rem',
    md: '0.5rem',
    lg: '0.75rem',
  },
  spacing: {
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    6: '1.5rem',
    8: '2rem',
  },
} as const;

export type Tokens = typeof tokens;
