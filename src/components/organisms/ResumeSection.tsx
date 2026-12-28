import styled from '@emotion/styled';
import DownloadResumeButton from '../atoms/DownloadResumeButton';
import { experienceSections } from '../../data/experience';
import { headingSection, sectionCentered } from '../../styles/layout';
import { media } from '../../styles/mixins';
import type { TimelineItem } from '../../types';

const Section = styled.section`
  ${sectionCentered};
  gap: 0;
`;

/* Three columns: who and when, the loom, what I did. The middle one stays empty for the cables. */
const columns = `
  display: grid;
  grid-template-columns: minmax(0, 0.62fr) clamp(150px, 15vw, 230px) minmax(0, 1fr);

  ${media.lg} {
    grid-template-columns: 4.5rem minmax(0, 1fr);
    margin-left: -0.75rem;
  }
`;

const Spine = styled.div`
  position: absolute;
  inset: 0 var(--section-padding-x);
  pointer-events: none;
  ${columns}

  span {
    grid-column: 2;
    height: 100%;
  }

  ${media.lg} {
    span {
      grid-column: 1;
    }
  }
`;

const Row = styled.div`
  ${columns}
`;

const Left = styled.div`
  grid-column: 1;
  text-align: right;

  ${media.lg} {
    grid-column: 2;
    text-align: left;
  }
`;

const Right = styled.div`
  grid-column: 3;

  ${media.lg} {
    grid-column: 2;
  }
`;

const Title = styled.h2`
  ${headingSection};

  ${media.lg} {
    margin-bottom: 1rem;
  }
`;

const Intro = styled.p`
  max-width: 40ch;
  margin-bottom: 1.25rem;
  color: var(--text-muted);
  font-size: var(--text-body);
`;

const Part = styled.section`
  margin-top: clamp(5rem, 16vh, 10rem);
`;

const PartTitle = styled.h3`
  font-size: 1.05rem;
  font-weight: 600;
  font-stretch: 100%;
  letter-spacing: -0.01em;
  color: var(--text-muted);
`;

const Entries = styled.ol`
  list-style: none;
`;

const Entry = styled.li`
  position: relative;
  padding-top: clamp(1.5rem, 4vh, 2.5rem);
  padding-bottom: clamp(2.5rem, 9vh, 6rem);
`;

/* Marks where the loom is tied: level with the first line of the role. */
const Tie = styled.span`
  position: absolute;
  top: clamp(1.5rem, 4vh, 2.5rem);
  left: 0;
  height: 1.8rem;
`;

const Role = styled.h4`
  font-size: var(--text-h2);
  line-height: 1.08;
`;

const Meta = styled.p`
  margin-top: 0.55rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;

  strong {
    display: block;
    font-weight: 600;
    color: var(--text-primary);
  }

  ${media.lg} {
    margin-bottom: 1.1rem;
  }
`;

const Points = styled.ul`
  list-style: none;
  display: grid;
  gap: 0.85rem;
  max-width: 62ch;
  padding-top: 0.35rem;
  line-height: 1.55;
  text-wrap: pretty;

  li + li {
    color: var(--text-muted);
  }
`;

function TimelineRow({ item }: { item: TimelineItem }) {
  return (
    <Entry>
      <Tie data-loom="tie" aria-hidden="true" />
      <Row>
        <Left>
          <Role>{item.title}</Role>
          <Meta>
            <strong>{item.subtitle}</strong>
            {item.date}
            {item.gpa && <>, {item.gpa}</>}
          </Meta>
        </Left>
        {item.bullets && (
          <Right>
            <Points>
              {item.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </Points>
          </Right>
        )}
      </Row>
    </Entry>
  );
}

export default function ResumeSection() {
  return (
    <Section aria-labelledby="resume-title">
      <Spine aria-hidden="true">
        <span data-loom="spine" />
      </Spine>
      <Row>
        <Left>
          <Title id="resume-title">Resume</Title>
        </Left>
        <Right>
          <Intro>Where the work happened, most recent first.</Intro>
          <DownloadResumeButton />
        </Right>
      </Row>

      {experienceSections.map((part) => (
        <Part key={part.id} id={part.id} aria-labelledby={`${part.id}-title`}>
          <Row>
            <Left>
              <PartTitle id={`${part.id}-title`}>{part.title}</PartTitle>
            </Left>
          </Row>
          <Entries>
            {part.items.map((item) => (
              <TimelineRow key={item.title + item.date} item={item} />
            ))}
          </Entries>
        </Part>
      ))}
    </Section>
  );
}
