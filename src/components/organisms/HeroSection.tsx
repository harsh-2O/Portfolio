import { useEffect, useState, type ComponentType } from 'react';
import styled from '@emotion/styled';
import { motion } from '../../lib/motion';
import { heroContainer, heroItem } from '../../motion/variants';
import { CONTACT, HERO, STATUS } from '../../config/site';
import { useIntro } from '../../context/IntroContext';
import { scrollToSection } from '../../lib/scroll';
import { sectionContainer, headingHero } from '../../styles/layout';
import { media } from '../../styles/mixins';
import ErrorBoundary from '../atoms/ErrorBoundary';
import MagneticButton from '../atoms/MagneticButton';
import CopyChip from '../atoms/CopyChip';
import StatusChip from '../molecules/StatusChip';

const Section = styled.section`
  ${sectionContainer};
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 2rem;
  min-height: 100svh;
  padding-top: calc(var(--header-height) + clamp(1rem, 4vh, 3rem));
  padding-bottom: clamp(1.75rem, 5vh, 3.5rem);
`;

/* No z-index: the cable canvas is painted over the letters and under the copy. */
const Name = styled(motion.h1)`
  ${headingHero};
  margin-left: -0.05em;

  span {
    display: block;
  }

  ${media.md} {
    font-stretch: 100%;
    font-size: clamp(4.5rem, 27vw, 9rem);
  }
`;

const Foot = styled(motion.div)`
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 34rem) auto;
  justify-content: space-between;
  align-items: end;
  gap: 1.5rem 3rem;

  ${media.lg} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Lede = styled.p`
  font-size: clamp(1.15rem, 0.95rem + 0.8vw, 1.65rem);
  font-weight: 500;
  line-height: 1.32;
  letter-spacing: -0.015em;
  text-wrap: pretty;
  margin-top: 0.85rem;

  ${media.lg} {
    max-width: 62vw;
  }

  ${media.md} {
    max-width: 74vw;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;

  ${media.md} {
    flex-direction: column;
    align-items: flex-start;
  }
`;

export default function HeroSection() {
  const { introDone } = useIntro();
  // Held in state rather than React.lazy: lazy() components can be warmed
  // eagerly, which fetched the WebGL chunk even when it never rendered.
  const [World, setWorld] = useState<ComponentType | null>(null);
  // If no intro plays (repeat visit, reduced motion) render the settled state at once for LCP.
  const [skipEntrance] = useState(introDone);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData === true || /2g/.test(connection?.effectiveType ?? '')) return;

    let alive = true;
    const start = () => {
      void import('../../world/WorldCanvas').then((mod) => {
        if (alive) setWorld(() => mod.default);
      });
    };
    // Safari has no requestIdleCallback.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 200);
    return () => {
      alive = false;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else window.clearTimeout(idle as number);
    };
  }, []);

  const entrance = { initial: skipEntrance ? false : ('hidden' as const), animate: introDone ? 'visible' : 'hidden' };

  return (
    <Section id="main-section" aria-labelledby="hero-title">
      <Name id="hero-title" aria-label="Harsh Mehta">
        <span aria-hidden="true">Harsh</span>
        <span aria-hidden="true">Mehta</span>
      </Name>

      {World && (
        <ErrorBoundary>
          <World />
        </ErrorBoundary>
      )}

      <Foot variants={heroContainer} {...entrance}>
        <motion.div variants={heroItem}>
          <StatusChip label={STATUS.label} now={STATUS.now} next={STATUS.next} />
          <Lede>{HERO.lede}</Lede>
        </motion.div>
        <motion.div variants={heroItem}>
          <Actions>
            <MagneticButton onClick={() => scrollToSection('projects-section')} data-cursor="Work">
              See the work
            </MagneticButton>
            <CopyChip value={CONTACT.email} label="Email address" />
          </Actions>
        </motion.div>
      </Foot>
    </Section>
  );
}
