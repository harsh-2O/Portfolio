import styled from '@emotion/styled';
import SectionHeader from '../molecules/SectionHeader';
import { useTestimonials } from '../../hooks/useTestimonials';
import { sectionCentered } from '../../styles/layout';
import { media } from '../../styles/mixins';

const Section = styled.section`
  ${sectionCentered};
  gap: 0;
`;

const List = styled.ul`
  list-style: none;
  display: grid;
  gap: clamp(3rem, 9vh, 6rem);
`;

const Item = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 17rem);
  gap: 1rem clamp(2rem, 6vw, 6rem);
  align-items: start;

  ${media.lg} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Pull = styled.blockquote`
  font-size: clamp(1.4rem, 1rem + 1.7vw, 2.5rem);
  font-weight: 550;
  line-height: 1.16;
  letter-spacing: -0.03em;
  text-wrap: pretty;
`;

const Full = styled.details`
  margin-top: 1rem;

  summary {
    width: fit-content;
    min-height: 2.75rem;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
    color: var(--accent-text);
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  p {
    max-width: 68ch;
    line-height: 1.6;
    color: var(--text-muted);
  }
`;

const Who = styled.p`
  color: var(--text-muted);
  line-height: 1.45;

  strong {
    display: block;
    font-weight: 650;
    color: var(--text-primary);
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 600;
    color: var(--accent-text);
  }
`;

export default function TestimonialsSection() {
  const testimonials = useTestimonials();
  if (testimonials.length === 0) return null;

  return (
    <Section aria-labelledby="testimonials-title">
      <SectionHeader title="From colleagues" titleId="testimonials-title" />
      <List>
        {testimonials.map((t) => (
          <Item key={t.id}>
            <div>
              <Pull>{t.highlight ?? t.quote}</Pull>
              {t.highlight && (
                <Full>
                  <summary>Read the full recommendation</summary>
                  <p>{t.quote}</p>
                </Full>
              )}
            </div>
            <Who>
              <strong>{t.author}</strong>
              {t.position}
              {t.linkedin && (
                <>
                  <br />
                  <a href={t.linkedin} target="_blank" rel="noopener noreferrer">
                    LinkedIn profile
                  </a>
                </>
              )}
            </Who>
          </Item>
        ))}
      </List>
    </Section>
  );
}
