import styled from '@emotion/styled';
import SectionHeader from '../molecules/SectionHeader';
import { certifications } from '../../data/certifications';
import { sectionCentered } from '../../styles/layout';
import { media } from '../../styles/mixins';

const Section = styled.section`
  ${sectionCentered};
  gap: 0;
`;

const List = styled.ul`
  list-style: none;
`;

const Row = styled.a`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 17rem) 6rem;
  align-items: baseline;
  gap: 0.2rem 2rem;
  padding: 1.15rem 0;
  border-top: 1px solid var(--border);
  color: var(--text-muted);

  strong {
    font-size: clamp(1.1rem, 1rem + 0.5vw, 1.45rem);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.2;
    color: var(--text-primary);
  }

  span:last-of-type {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  @media (hover: hover) {
    &:hover strong {
      color: var(--accent-text);
    }
  }

  ${media.md} {
    grid-template-columns: minmax(0, 1fr) auto;

    strong {
      grid-column: 1 / -1;
    }
  }
`;

export default function CertificationsSection() {
  return (
    <Section aria-labelledby="certifications-title">
      <SectionHeader title="Certifications" titleId="certifications-title" />
      <List>
        {certifications.map((cert) => (
          <li key={cert.id}>
            <Row href={cert.credentialUrl} target="_blank" rel="noopener noreferrer" data-cursor="Open">
              <strong>{cert.name}</strong>
              <span>{cert.issuer.split(' · ').join(', ')}</span>
              <span>{cert.date}</span>
            </Row>
          </li>
        ))}
      </List>
    </Section>
  );
}
