import type { NavSection } from '../types';

export interface NavItem {
  section: NavSection;
  label: string;
  targetId: string;
}

/** Header entries, in page order. */
export const NAV_ITEMS: NavItem[] = [
  { section: 'resume', label: 'Resume', targetId: 'resume-section' },
  { section: 'projects', label: 'Work', targetId: 'projects-section' },
  { section: 'skills', label: 'Skills', targetId: 'tech-section' },
  { section: 'blog', label: 'Writing', targetId: 'blog-section' },
  { section: 'contact', label: 'Contact', targetId: 'footer-section' },
];

export interface SectionSpec {
  /** DOM id of the section wrapper. */
  id: string;
  /** Nav item highlighted while this section is in view. */
  nav: NavSection;
  /** Shown in the command palette; omit for decorative strips. */
  label?: string;
}

/** Every section on the page, top to bottom. Drives scroll-spy and the palette. */
export const SECTION_SPECS: SectionSpec[] = [
  { id: 'main-section', nav: 'home', label: 'Home' },
  { id: 'resume-section', nav: 'resume', label: 'Resume' },
  { id: 'projects-section', nav: 'projects', label: 'Work' },
  { id: 'tech-section', nav: 'skills', label: 'Skills' },
  { id: 'workflow-section', nav: 'skills', label: 'Dev Workflow' },
  { id: 'certifications-section', nav: 'skills', label: 'Certifications' },
  { id: 'blog-section', nav: 'blog', label: 'Writing' },
  { id: 'testimonials-section', nav: 'blog', label: 'Recommendations' },
  { id: 'footer-section', nav: 'contact', label: 'Contact' },
];
