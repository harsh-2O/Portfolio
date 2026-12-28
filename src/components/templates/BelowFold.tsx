import { Fragment, lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import styled from '@emotion/styled';
import SectionFallback from '../atoms/SectionFallback';
import LazyWhenVisible from '../molecules/LazyWhenVisible';

const ResumeSection = lazy(() => import('../organisms/ResumeSection'));
const ProjectsSection = lazy(() => import('../organisms/ProjectsSection'));
const SkillsSection = lazy(() => import('../organisms/SkillsSection'));
const DevWorkflowSection = lazy(() => import('../organisms/DevWorkflowSection'));
const CertificationsSection = lazy(() => import('../organisms/CertificationsSection'));
const BlogSection = lazy(() => import('../organisms/BlogSection'));
const TestimonialsSection = lazy(() => import('../organisms/TestimonialsSection'));
const ContactSection = lazy(() => import('../organisms/ContactSection'));
const FooterSection = lazy(() => import('../organisms/FooterSection'));

/* Text sits above the fixed cable canvas. */
const Content = styled.div`
  position: relative;
  z-index: 2;
`;

/* Open floor between the quieter sections, where the last cable crosses the page. */
const Gap = styled.div`
  height: clamp(210px, 40vh, 400px);
`;

const SECTIONS: { id: string; minHeight: number; Section: LazyExoticComponent<ComponentType>; gap?: boolean }[] = [
  { id: 'resume-section', minHeight: 2600, Section: ResumeSection },
  { id: 'projects-section', minHeight: 2400, Section: ProjectsSection },
  { id: 'tech-section', minHeight: 3600, Section: SkillsSection },
  { id: 'workflow-section', minHeight: 600, Section: DevWorkflowSection, gap: true },
  { id: 'certifications-section', minHeight: 600, Section: CertificationsSection, gap: true },
  { id: 'blog-section', minHeight: 900, Section: BlogSection, gap: true },
  { id: 'testimonials-section', minHeight: 900, Section: TestimonialsSection, gap: true },
];

/**
 * Below-fold content. Every wrapper carries the section id used by scroll-spy,
 * the nav and the command palette, so targets exist before the chunk loads.
 */
export default function BelowFold() {
  return (
    <Content>
      {SECTIONS.map(({ id, minHeight, Section, gap }) => (
        <Fragment key={id}>
          {gap && <Gap data-loom="gap" aria-hidden="true" />}
          <LazyWhenVisible id={id} minHeight={minHeight}>
            <Suspense fallback={<SectionFallback minHeight={minHeight} />}>
              <Section />
            </Suspense>
          </LazyWhenVisible>
        </Fragment>
      ))}
      <Gap data-loom="gap" aria-hidden="true" />
      <LazyWhenVisible id="footer-section" minHeight={900}>
        <Suspense fallback={<SectionFallback minHeight={900} />}>
          <ContactSection />
          <FooterSection />
        </Suspense>
      </LazyWhenVisible>
    </Content>
  );
}
