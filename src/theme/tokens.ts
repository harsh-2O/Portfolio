/**
 * Design tokens — the single source of truth for colour, typography, spacing,
 * radii, shadows and motion. `GlobalStyles` turns these into CSS custom
 * properties; components consume the variables, never the raw values.
 */

export type Easing4 = [number, number, number, number];

export const fonts = {
  display: "'Archivo', 'Helvetica Neue', Arial, sans-serif",
  sans: "'Archivo', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
  /** Real code only. Labels and data use the sans. */
  code: "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
} as const;

/** Seconds (framer-motion units). CSS receives millisecond equivalents. */
export const durations = {
  fast: 0.15,
  base: 0.3,
  slow: 0.6,
  slower: 0.9,
  intro: 1.1,
} as const;

export const easings: Record<'standard' | 'out' | 'inOut' | 'in', Easing4> = {
  standard: [0.25, 0.1, 0.25, 1],
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
  in: [0.7, 0, 0.84, 0],
};

export const springs = {
  snappy: { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 },
  soft: { type: 'spring', stiffness: 170, damping: 26 },
  magnetic: { type: 'spring', stiffness: 160, damping: 16, mass: 0.2 },
  cursor: { type: 'spring', stiffness: 260, damping: 24, mass: 0.5 },
} as const;

export const space = {
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.5rem',
  6: '2rem',
  7: '3rem',
  8: '4rem',
  9: '6rem',
} as const;

export const radii = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  pill: '999px',
} as const;

/** Contrast notes: every text token clears 4.5:1 on `bg` and `surface`. */
export interface Palette {
  bg: string;
  bgTop: string;
  surface: string;
  surfaceElevated: string;
  surfaceSunken: string;
  bandTint: string;
  text: string;
  textRgb: string;
  textMuted: string;
  textFaint: string;
  textOnAccent: string;
  textInverse: string;
  accent: string;
  accentText: string;
  accentSubtle: string;
  accentLine: string;
  accentRgb: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkText: string;
  shadowSm: string;
  shadowMd: string;
  shadowLg: string;
  scrollbar: string;
  scrollbarHover: string;
  headerBg: string;
  overlay: string;
  cursorRing: string;
  grainOpacity: string;
  codeBg: string;
  codeText: string;
}

/** Daylight: cool grey ground, navy ink, cable blue accent. */
export const light: Palette = {
  bg: '#E2E8ED',
  bgTop: '#E2E8ED',
  surface: '#EEF2F5',
  surfaceElevated: '#F6F8FA',
  surfaceSunken: '#D5DDE4',
  bandTint: 'transparent',
  text: '#0E1C2E',
  textRgb: '14, 28, 46',
  textMuted: '#435366',
  textFaint: '#516173',
  textOnAccent: '#FFFFFF',
  textInverse: '#F2F5F7',
  accent: '#1D46D8',
  accentText: '#1A3FC2',
  accentSubtle: 'rgba(29, 70, 216, 0.09)',
  accentLine: 'rgba(29, 70, 216, 0.4)',
  accentRgb: '29, 70, 216',
  border: 'rgba(14, 28, 46, 0.14)',
  borderStrong: 'rgba(14, 28, 46, 0.42)',
  ink: '#0E1C2E',
  inkText: '#F2F5F7',
  shadowSm: '0 1px 2px rgba(14, 28, 46, 0.04)',
  shadowMd: '0 12px 32px -16px rgba(14, 28, 46, 0.18)',
  shadowLg: '0 32px 64px -24px rgba(14, 28, 46, 0.28)',
  scrollbar: 'rgba(14, 28, 46, 0.16)',
  scrollbarHover: 'rgba(14, 28, 46, 0.3)',
  headerBg: '#EEF2F5',
  overlay: 'rgba(14, 28, 46, 0.45)',
  cursorRing: 'rgba(14, 28, 46, 0.5)',
  grainOpacity: '0.035',
  codeBg: '#0E1C2E',
  codeText: '#EAF0F5',
};

/** Night: navy ground, pale ink, cable yellow accent. */
export const dark: Palette = {
  bg: '#0E1C2E',
  bgTop: '#0E1C2E',
  surface: '#15263B',
  surfaceElevated: '#1B2F47',
  surfaceSunken: '#0A1524',
  bandTint: 'transparent',
  text: '#EDF2F6',
  textRgb: '237, 242, 246',
  textMuted: '#A9B8C7',
  textFaint: '#8FA0B1',
  textOnAccent: '#0E1C2E',
  textInverse: '#0E1C2E',
  accent: '#FFC41F',
  accentText: '#FFCB3D',
  accentSubtle: 'rgba(255, 196, 31, 0.12)',
  accentLine: 'rgba(255, 196, 31, 0.45)',
  accentRgb: '255, 196, 31',
  border: 'rgba(237, 242, 246, 0.15)',
  borderStrong: 'rgba(237, 242, 246, 0.42)',
  ink: '#EDF2F6',
  inkText: '#0E1C2E',
  shadowSm: '0 1px 2px rgba(0, 0, 0, 0.3)',
  shadowMd: '0 12px 32px -16px rgba(0, 0, 0, 0.6)',
  shadowLg: '0 32px 64px -24px rgba(0, 0, 0, 0.7)',
  scrollbar: 'rgba(242, 237, 230, 0.16)',
  scrollbarHover: 'rgba(242, 237, 230, 0.3)',
  headerBg: '#15263B',
  overlay: 'rgba(4, 10, 18, 0.65)',
  cursorRing: 'rgba(237, 242, 246, 0.55)',
  grainOpacity: '0.05',
  codeBg: '#0A1524',
  codeText: '#EDF2F6',
};

const cssEase = (e: Easing4) => `cubic-bezier(${e.join(', ')})`;
const ms = (s: number) => `${Math.round(s * 1000)}ms`;

/** Theme-independent tokens: type, motion, spacing, radii. */
export function staticTokensToCss(): string {
  return `
    --font-display: ${fonts.display};
    --font-primary: ${fonts.sans};
    --font-code: ${fonts.code};

    --dur-fast: ${ms(durations.fast)};
    --dur-base: ${ms(durations.base)};
    --dur-slow: ${ms(durations.slow)};
    --dur-slower: ${ms(durations.slower)};
    --dur-intro: ${ms(durations.intro)};

    --ease-standard: ${cssEase(easings.standard)};
    --ease-out: ${cssEase(easings.out)};
    --ease-in-out: ${cssEase(easings.inOut)};
    --ease-in: ${cssEase(easings.in)};

    --transition: var(--dur-base) var(--ease-standard);
    --transition-fast: var(--dur-fast) var(--ease-standard);

    ${Object.entries(space).map(([k, v]) => `--space-${k}: ${v};`).join('\n    ')}
    ${Object.entries(radii).map(([k, v]) => `--radius-${k}: ${v};`).join('\n    ')}
    --card-radius: ${radii.lg};
  `;
}

/** Theme-dependent tokens. Legacy names are kept so existing sections keep rendering. */
export function paletteToCss(p: Palette): string {
  return `
    --background: ${p.bg};
    --background-top: ${p.bgTop};
    --surface: ${p.surface};
    --surface-elevated: ${p.surfaceElevated};
    --surface-sunken: ${p.surfaceSunken};
    --band-tint: ${p.bandTint};

    --text-primary: ${p.text};
    --text-rgb: ${p.textRgb};
    --text-muted: ${p.textMuted};
    --text-faint: ${p.textFaint};
    --text-on-accent: ${p.textOnAccent};
    --text-inverse: ${p.textInverse};

    --accent: ${p.accent};
    --accent-text: ${p.accentText};
    --accent-subtle: ${p.accentSubtle};
    --accent-line: ${p.accentLine};
    --accent-rgb: ${p.accentRgb};

    --border: ${p.border};
    --border-strong: ${p.borderStrong};
    --card-border: ${p.border};

    --ink: ${p.ink};
    --ink-text: ${p.inkText};

    --shadow-sm: ${p.shadowSm};
    --shadow-md: ${p.shadowMd};
    --shadow-lg: ${p.shadowLg};

    --scrollbar-thumb: ${p.scrollbar};
    --scrollbar-thumb-hover: ${p.scrollbarHover};
    --header-bg: ${p.headerBg};
    --overlay: ${p.overlay};
    --cursor-ring: ${p.cursorRing};
    --grain-opacity: ${p.grainOpacity};
    --code-bg: ${p.codeBg};
    --code-text: ${p.codeText};
    --focus-ring: 0 0 0 2px ${p.bg}, 0 0 0 4px ${p.accent};

  `;
}
