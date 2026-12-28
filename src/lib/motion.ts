/**
 * LazyMotion-compatible motion primitives — `m` under the hood for tree-shaking.
 * Import from here instead of 'framer-motion' directly.
 */
export {
  m as motion,
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domMax,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export type { Transition, Variants } from 'framer-motion';
