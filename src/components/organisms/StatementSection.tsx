import styled from '@emotion/styled';
import { sectionContainer } from '../../styles/layout';
import { media } from '../../styles/mixins';

/** Each figure also appears in the experience data below. */
const PROOF = [
  { figure: '2 hours to 5 minutes', text: 'Incident response at Searce, before and after.' },
  { figure: '30+ APIs in 22 days', text: 'A retrieval system over stock market data, taken to production.' },
  { figure: '2,400+ technicians', text: 'Field staff working from one React Native app.' },
];

const Section = styled.section`
  ${sectionContainer};
  position: relative;
  z-index: 2;
  padding-top: 72vh;
  padding-bottom: 26vh;

  ${media.lg} {
    padding-top: 60vh;
    padding-bottom: 14vh;
  }
`;

/* The cables straighten in the left half, so the words keep to the right. */
const Inner = styled.div`
  margin-left: 52%;

  ${media.lg} {
    margin-left: 38%;
  }

  ${media.md} {
    margin-left: 5.25rem;
  }
`;

const Claim = styled.h2`
  /* Sized so "running straight." always fits on one line of its column. */
  font-size: min(var(--text-h1), 4.1vw);
  letter-spacing: -0.04em;
  line-height: 1;

  span {
    display: block;
  }

  ${media.lg} {
    font-size: var(--text-h1);
  }
`;

const Facts = styled.ul`
  list-style: none;
  display: grid;
  gap: clamp(3rem, 14vh, 8rem);
  margin-top: clamp(4rem, 22vh, 12rem);

  strong {
    display: block;
    font-size: var(--text-h2);
    font-weight: 650;
    font-stretch: 112%;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  span {
    display: block;
    max-width: 30ch;
    margin-top: 0.5rem;
    color: var(--text-muted);
  }
`;

export default function StatementSection() {
  return (
    <Section aria-labelledby="statement-title">
      <Inner>
        <Claim id="statement-title">
          <span>Systems reach me tangled. </span>
          <span>I leave them running straight.</span>
        </Claim>
        <Facts>
          {PROOF.map((p) => (
            <li key={p.figure}>
              <strong>{p.figure}</strong>
              <span>{p.text}</span>
            </li>
          ))}
        </Facts>
      </Inner>
    </Section>
  );
}
