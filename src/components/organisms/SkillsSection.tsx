import { useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { buildSkillGroups, type SkillGroup } from '../../data/skillGroups';
import { useActiveId } from '../../hooks/useActiveId';
import { on } from '../../lib/events';
import { SKILL_COLOR } from '../../world/colors';
import { world } from '../../world/bridge';
import { headingSection, sectionCentered } from '../../styles/layout';
import { media } from '../../styles/mixins';

const Section = styled.section`
  ${sectionCentered};
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 0 clamp(1rem, 3vw, 3rem);
  padding-top: 0;
  padding-bottom: 0;

  ${media.md} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

/* Holds the cut cable in view while the groups scroll past. */
const Stage = styled.div`
  position: sticky;
  top: 0;
  height: 100vh;

  ${media.md} {
    position: relative;
    height: 92vw;
    order: 1;
  }
`;

const Intro = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 78vh;

  p {
    max-width: 38ch;
    margin-top: 1rem;
    color: var(--text-muted);
    font-size: var(--text-body);
    line-height: 1.55;
  }

  ${media.md} {
    min-height: 0;
    padding: 2rem 0 3.5rem;
  }
`;

const Title = styled.h2`
  ${headingSection};
`;

const Groups = styled.div`
  ${media.md} {
    order: 2;
  }
`;

const Group = styled.section`
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 88vh;

  h3 {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: var(--text-h2);
    margin-bottom: 1.25rem;
  }

  ${media.md} {
    min-height: 0;
    padding-bottom: 3rem;
  }
`;

const Swatch = styled.i<{ $color: string }>`
  width: 0.95rem;
  height: 0.95rem;
  border-radius: 50%;
  border: 0.24rem solid ${({ $color }) => $color};
  background: #e08a4a;
`;

const Chips = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem 1.35rem;
  margin-left: -0.1rem;
`;

const Chip = styled.button`
  min-height: 2.6rem;
  font-size: clamp(1.05rem, 0.95rem + 0.5vw, 1.4rem);
  font-weight: 500;
  letter-spacing: -0.015em;
  color: var(--text-primary);
  text-decoration: underline transparent;
  text-decoration-thickness: 2px;
  text-underline-offset: 0.3em;
  transition: text-decoration-color var(--transition-fast);

  &[aria-pressed='true'] {
    text-decoration-color: var(--accent);
  }
`;

const Detail = styled.p`
  min-height: 5.2em;
  max-width: 46ch;
  margin-top: 1rem;
  color: var(--text-muted);
  line-height: 1.55;
`;

const slug = (group: SkillGroup) => `skills-${group.toLowerCase().replace(/[^a-z]+/g, '-')}`;

export default function SkillsSection() {
  const groups = useMemo(() => buildSkillGroups(), []);
  const ids = useMemo(() => ['skills-intro', ...groups.map((g) => slug(g.group))], [groups]);
  const activeId = useActiveId(ids);
  const [picked, setPicked] = useState<string | null>(null);

  // On phones the cable sits above every group, so it stays fully lit there.
  useEffect(() => {
    const sideBySide = window.matchMedia('(min-width: 769px)').matches;
    world.skillGroup = sideBySide ? (groups.find((g) => slug(g.group) === activeId)?.group ?? null) : null;
  }, [activeId, groups]);

  useEffect(() => {
    world.skill = picked;
  }, [picked]);

  useEffect(() => on('skill-picked', ({ name }) => setPicked(name)), []);

  return (
    <Section aria-labelledby="tech-title">
      <Groups>
        <Intro id="skills-intro">
          <Title id="tech-title">Skills</Title>
          <p>Cut the cable and there are 44 conductors inside. The longer the strand, the better I know the tool.</p>
        </Intro>
        {groups.map(({ group, skills }) => {
          const current = skills.find((s) => s.name === picked) ?? skills[0];
          return (
            <Group key={group} id={slug(group)} aria-label={group}>
              <h3>
                <Swatch $color={SKILL_COLOR[group]} aria-hidden="true" />
                {group.split(' · ').join(', ')}
              </h3>
              <Chips>
                {skills.map((s) => (
                  <li key={s.name}>
                    <Chip
                      type="button"
                      aria-pressed={s.name === current.name}
                      onClick={() => setPicked(s.name)}
                      onFocus={() => setPicked(s.name)}
                      onPointerEnter={() => setPicked(s.name)}
                    >
                      {s.name}
                    </Chip>
                  </li>
                ))}
              </Chips>
              <Detail>{current.description}</Detail>
            </Group>
          );
        })}
      </Groups>
      <Stage data-loom="stage" aria-hidden="true" />
    </Section>
  );
}
