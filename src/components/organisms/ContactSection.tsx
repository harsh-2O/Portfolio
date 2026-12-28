import styled from '@emotion/styled';
import ContactForm from '../molecules/ContactForm';
import CopyChip from '../atoms/CopyChip';
import { CONTACT, SOCIAL_LINKS } from '../../config/site';
import { headingSection, sectionContainer } from '../../styles/layout';
import { media } from '../../styles/mixins';

const Section = styled.section`
  ${sectionContainer};
  padding-top: var(--section-padding-top);
`;

const Headline = styled.h2`
  ${headingSection};
  font-size: clamp(2.5rem, 1rem + 6.6vw, 8rem);
  max-width: 12ch;
`;

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: clamp(2rem, 5vw, 5rem);
  align-items: start;
  margin-top: clamp(2rem, 5vw, 4rem);

  ${media.lg} {
    grid-template-columns: minmax(0, 1fr);
    gap: 2.5rem;
  }
`;

const Side = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  min-width: 0;
`;

const Lede = styled.p`
  font-size: var(--text-body);
  line-height: 1.65;
  color: var(--text-muted);
  max-width: 36ch;
`;

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const Socials = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.5rem;
`;

const SocialLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 44px;
  font-size: 0.9rem;
  color: var(--text-muted);
  transition: color var(--transition-fast);

  @media (hover: hover) {
    &:hover {
      color: var(--text-primary);
    }
  }
`;

/* The last cable plugs in here once the page has been scrolled to its end. */
const Finish = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  height: clamp(200px, 34vh, 340px);

  span {
    position: absolute;
    left: 46%;
  }

  p {
    margin-left: calc(46% + 17rem);
    font-size: var(--text-h2);
    font-weight: 650;
    font-stretch: 112%;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  ${media.md} {
    height: 190px;

    span {
      left: 26%;
    }

    p {
      margin-left: calc(26% + 9.2rem);
      font-size: 1.15rem;
    }
  }
`;

export default function ContactSection() {
  return (
    <Section aria-labelledby="contact-title">
      <Headline id="contact-title">Let&apos;s build something precise.</Headline>

      <Layout>
        <Side>
          <Lede>
            Working on a system that needs untangling, or have a question about something here? Write to me and I will
            reply from Surat.
          </Lede>
          <Chips>
            <CopyChip value={CONTACT.email} label="Email address" />
            <CopyChip value={CONTACT.phone} label="Phone number" />
          </Chips>
          <Socials>
            {SOCIAL_LINKS.map((link) => (
              <li key={link.label}>
                <SocialLink href={link.href} target="_blank" rel="noopener noreferrer" data-cursor="Open">
                  {link.label}
                </SocialLink>
              </li>
            ))}
          </Socials>
        </Side>

        <ContactForm />
      </Layout>

      <Finish>
        <span data-loom="socket" aria-hidden="true" />
        <p>End of the line.</p>
      </Finish>
    </Section>
  );
}
