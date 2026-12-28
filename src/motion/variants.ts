/**
 * Centralised framer-motion variants and transitions.
 * Every duration and easing references `theme/tokens` — no magic numbers here.
 */
import type { Transition, Variants } from '../lib/motion';
import { durations, easings, springs } from '../theme/tokens';

export const transitions = {
  fast: { duration: durations.fast, ease: easings.standard },
  base: { duration: durations.base, ease: easings.standard },
  out: { duration: durations.slow, ease: easings.out },
  slow: { duration: durations.slower, ease: easings.out },
} satisfies Record<string, Transition>;

/* ── Overlays ────────────────────────────────────────────────────── */

export const overlayFade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitions.base },
  exit: { opacity: 0, transition: transitions.fast },
};

export const panelIn: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: durations.base, ease: easings.out } },
  exit: { opacity: 0, y: 8, scale: 0.985, transition: transitions.fast },
};

/* ── Shared transitions ──────────────────────────────────────────── */

export const navIndicator: Transition = springs.snappy;
export const softSpring: Transition = springs.soft;

/** `useSpring` takes bare spring options (no `type`). */
export const cursorSpringOptions = {
  stiffness: springs.cursor.stiffness,
  damping: springs.cursor.damping,
  mass: springs.cursor.mass,
};

/* ── Hero ────────────────────────────────────────────────────────── */

export const heroContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

export const heroItem: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: durations.slow, ease: easings.out } },
};

export const magneticSpringOptions = {
  stiffness: springs.magnetic.stiffness,
  damping: springs.magnetic.damping,
  mass: springs.magnetic.mass,
};

/** Icon swap used by copy chips: copy glyph out, check glyph in. */
export const iconSwap: Variants = {
  hidden: { opacity: 0, scale: 0.6, rotate: -45 },
  visible: { opacity: 1, scale: 1, rotate: 0, transition: { duration: durations.base, ease: easings.out } },
  exit: { opacity: 0, scale: 0.6, rotate: 45, transition: transitions.fast },
};
