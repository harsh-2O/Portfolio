import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import SectionHeader from '../molecules/SectionHeader';
import { projects, CATEGORY_META, PROJECT_CATEGORIES } from '../../data/projects';
import { on } from '../../lib/events';
import { lockScroll, unlockScroll } from '../../lib/scroll';
import { sectionCentered } from '../../styles/layout';
import { media } from '../../styles/mixins';
import { CATEGORY_COLOR } from '../../world/colors';
import { world } from '../../world/bridge';
import type { Project } from '../../types';

const ProjectModal = lazy(() => import('./ProjectModal'));

const Section = styled.section`
  ${sectionCentered};
  gap: 0;
  padding-top: clamp(8rem, 26vh, 16rem);
`;

/* Leaves the right edge to the loom on phones. */
const Head = styled.div`
  ${media.md} {
    padding-right: 5rem;
  }
`;

/* The loom runs down this line; every project cable leaves from it. */
const Rail = styled.span`
  position: absolute;
  top: 0;
  right: calc(var(--section-padding-x) + 1.5rem);
  width: 0;

  ${media.md} {
    right: 1.6rem;
  }
`;

const Group = styled.section`
  & + & {
    margin-top: clamp(3rem, 10vh, 6rem);
  }
`;

const GroupHead = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  color: var(--text-muted);
  padding-bottom: 0.75rem;

  h3 {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.05rem;
    font-weight: 650;
    font-stretch: 100%;
    letter-spacing: -0.01em;
    color: var(--text-primary);
  }

  ${media.md} {
    padding-right: 4rem;
  }
`;

/* A short offcut of the same cable, so the colour reads as a key. */
const Swatch = styled.i<{ $color: string }>`
  width: 1.9rem;
  height: 0.6rem;
  border-radius: var(--radius-pill);
  background: ${({ $color }) => $color};
`;

const List = styled.ul`
  list-style: none;
`;

const Trigger = styled.button`
  position: relative;
  display: block;
  width: 100%;
  padding: clamp(1.1rem, 2.6vh, 1.75rem) 0;
  text-align: left;
  color: var(--text-primary);

  /* Title and copy stop short of the jack. */
  > span {
    display: block;
    width: 52%;
  }

  ${media.md} {
    > span {
      width: calc(100% - 7.5rem);
    }
  }
`;

const Title = styled.span`
  font-size: clamp(1.55rem, 0.9rem + 2.5vw, 3.4rem);
  font-weight: 700;
  font-stretch: 112%;
  line-height: 1.02;
  letter-spacing: -0.04em;
  text-wrap: balance;
  transition: font-stretch var(--dur-base) var(--ease-out);

  @media (hover: hover) {
    button:hover > & {
      font-stretch: 125%;
    }
  }
`;

const Sub = styled.span`
  margin-top: 0.5rem;
  color: var(--text-muted);
`;

const Port = styled.span`
  && {
    position: absolute;
    top: 50%;
    left: 63%;
    width: 0;
    height: 0;
  }

  ${media.md} {
    && {
      left: auto;
      right: 3.1rem;
    }
  }
`;

const setHover = (id: number | null) => () => {
  world.project = id;
};

export default function ProjectsSection() {
  const [selected, setSelected] = useState<Project | null>(null);

  const open = useCallback((project: Project) => {
    setSelected(project);
    lockScroll();
  }, []);

  const close = useCallback(() => {
    setSelected(null);
    unlockScroll();
  }, []);

  // Command palette → open a project, even if this section mounted after the request.
  useEffect(
    () =>
      on('open-project', ({ id }) => {
        const project = projects.find((p) => p.id === id);
        if (project) open(project);
      }),
    [open],
  );

  return (
    <>
      <Section aria-labelledby="projects-title">
        <Rail data-loom="rail" aria-hidden="true" />
        <Head>
          <SectionHeader
            title="Work"
            titleId="projects-title"
            subtitle="Thirteen projects, each on its own line. Open one to read how it was built."
          />
        </Head>

        {PROJECT_CATEGORIES.map((category) => (
          <Group key={category} aria-label={category}>
            <GroupHead>
              <h3>
                <Swatch $color={CATEGORY_COLOR[category]} aria-hidden="true" />
                {category}
              </h3>
              <span>{CATEGORY_META[category].description}</span>
            </GroupHead>
            <List>
              {projects
                .filter((p) => p.category === category)
                .map((project) => (
                  <li key={project.id}>
                    <Trigger
                      type="button"
                      aria-label={`Open case study: ${project.title}`}
                      onClick={() => open(project)}
                      onPointerEnter={setHover(project.id)}
                      onPointerLeave={setHover(null)}
                      onFocus={setHover(project.id)}
                      onBlur={setHover(null)}
                      data-cursor="Open"
                    >
                      <Title>{project.title}</Title>
                      <Sub>
                        {project.year}, {project.subtitle.split(' · ').join(', ')}
                      </Sub>
                      <Port data-loom="port" data-id={project.id} aria-hidden="true" />
                    </Trigger>
                  </li>
                ))}
            </List>
          </Group>
        ))}
      </Section>

      <Suspense fallback={null}>
        <ProjectModal project={selected} onClose={close} />
      </Suspense>
    </>
  );
}
