import type { ProjectCategory } from '../types';
import type { SkillGroup } from '../data/skillGroups';

/** Jacket colours of the loom. Fixed across themes, like real cable. */
export const CABLE = {
  yellow: '#FFC41F',
  blue: '#2563F5',
  green: '#0FA36B',
  orange: '#FF6B1A',
  violet: '#7B4CE0',
  red: '#E2362F',
  white: '#EEF2F4',
  slate: '#5C6E80',
} as const;

/** One cable colour per project category, shared by the DOM swatches and the 3D cables. */
export const CATEGORY_COLOR: Record<ProjectCategory, string> = {
  'AI & Machine Learning': CABLE.violet,
  'Data Science & Analytics': CABLE.green,
  'Full-Stack & Web': CABLE.blue,
  'Developer Tools': CABLE.orange,
};

export const SKILL_COLOR: Record<SkillGroup, string> = {
  Languages: CABLE.blue,
  'Systems · Cloud · Data': CABLE.green,
  'Modeling & Performance': CABLE.red,
  'AI & Tooling': CABLE.violet,
};

/** Cables that only fill out the loom; they carry no project. */
export const SPARE_COLORS = [CABLE.red, CABLE.white, CABLE.slate, CABLE.blue, CABLE.white, CABLE.green, CABLE.red, CABLE.orange];
