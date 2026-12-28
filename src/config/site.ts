/** Single source of truth for public site URL and contact details. */
export const SITE_URL = 'https://portfolio-delta-one-30.vercel.app';

export const CONTACT = {
  email: 'hdmehta406@gmail.com',
  phone: '+91 9725682374',
  linkedin: 'https://www.linkedin.com/in/harsh2o',
  github: 'https://github.com/harsh-2O',
  leetcode: 'https://leetcode.com/u/JamesHiding',
  portfolio: 'https://portfolio-delta-one-30.vercel.app',
} as const;

export const RESUME = {
  url: '/assets/resume/resume.pdf',
  fileName: 'Harsh-Mehta-Resume.pdf',
} as const;

export const SOCIAL_LINKS = [
  { label: 'GitHub', href: CONTACT.github },
  { label: 'LinkedIn', href: CONTACT.linkedin },
  { label: 'LeetCode', href: CONTACT.leetcode },
] as const;

/** Hero copy — every fact here also appears in the experience, skills or certification data. */
export const HERO = {
  lede: 'Software engineer. I build data infrastructure, backend systems and AI tooling that other engineers rely on.',
} as const;

/** Status chip — edit here. Add an optional `next` to render "now → next". */
export const STATUS: { label: string; now: string; next?: string } = {
  label: 'Currently',
  now: 'Surat, India',
};
