export interface TimelineItem {
  title: string;
  subtitle?: string;
  date: string;
  gpa?: string;
  bullets?: string[];
}

export interface ExperienceSectionData {
  id: string;
  title: string;
  items: TimelineItem[];
}

export interface ProjectHighlight {
  label: string;
  value: string;
}

export type ProjectCategory =
  | 'AI & Machine Learning'
  | 'Data Science & Analytics'
  | 'Full-Stack & Web'
  | 'Developer Tools';

export interface Project {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  image?: string;
  year: string;
  category: ProjectCategory;
  tags: string[];
  highlights: ProjectHighlight[];
  bullets: string[];
  /** Accent used for card thumbnail backdrop */
  accent: string;
  /** Public GitHub repository URL, when available */
  repoUrl?: string;
  /** Live deployment, when one exists. */
  liveUrl?: string;
  /**
   * Authored case-study copy. When absent the modal falls back to
   * description / bullets / highlights under Context, Approach and Impact.
   */
  caseStudy?: {
    problem: string;
    approach: string;
    impact: string;
  };
}

export interface Testimonial {
  id: number;
  quote: string;
  /** One sentence taken word for word from `quote`. */
  highlight?: string;
  author: string;
  position: string;
  /** LinkedIn relationship context, e.g. "Managed Harsh directly · Jul 2025" */
  context?: string;
  linkedin?: string;
}

export interface TechStackItem {
  name: string;
  icon: string;
  colorIcon: string;
}

export interface BlogPost {
  id: number;
  title: string;
  subtitle: string;
  date: string;
  readTime: string;
  tags: string[];
  excerpt: string;
  accent: string;
  /** Key points shown in the card preview */
  highlights: string[];
  /** One block per entry: paragraph, `## heading`, `- ` list, or fenced code. See BlogModal. */
  content: string[];
  sources?: { title: string; url: string }[];
}

export type NavSection = 'home' | 'resume' | 'projects' | 'skills' | 'blog' | 'contact';
