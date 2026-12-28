/**
 * The one place the DOM and the 3D world talk to each other. Values are read
 * every frame, so this is a plain mutable object rather than React state.
 */
import type { Anchors } from './paths';
import type { SkillGroup } from '../data/skillGroups';

export const world = {
  /** Project row under the pointer or focus. */
  project: null as number | null,
  /** Skill group being read; null lights them all. */
  skillGroup: null as SkillGroup | null,
  skill: null as string | null,
};

const rectOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, left: r.left, top: r.top + window.scrollY, y: r.top + window.scrollY + r.height / 2, bottom: r.bottom + window.scrollY };
};
const find = (name: string) => document.querySelector(`[data-loom="${name}"]`);
const findAll = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-loom="${name}"]`)];

/** Reads every `[data-loom]` anchor. Missing ones fall back so the loom still renders while sections mount. */
export function measureAnchors(width: number, viewport: number): Anchors {
  const docHeight = document.documentElement.scrollHeight;
  const spine = find('spine');
  const rail = find('rail');
  const socket = find('socket');
  const work = document.getElementById('projects-section');
  const ports = findAll('port').map((el) => {
    const r = rectOf(el);
    return { id: Number(el.dataset.id), x: r.x, y: r.y };
  });
  const spineTop = spine ? rectOf(spine).top : viewport * 2.2;
  const workTop = work ? Math.max(rectOf(work).top, spineTop + 600) : docHeight;

  return {
    width,
    viewport,
    docHeight,
    spineTop,
    spineX: spine ? rectOf(spine).x : width * 0.4,
    ties: findAll('tie').map((el) => rectOf(el).y),
    railX: rail ? rectOf(rail).x : width * 0.9,
    workTop,
    workEnd: work && ports.length ? rectOf(work).bottom : workTop + 400,
    ports,
    gaps: findAll('gap').map((el) => rectOf(el).y),
    socket: socket ? { x: rectOf(socket).x, y: rectOf(socket).y } : null,
  };
}
