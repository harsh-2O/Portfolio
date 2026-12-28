import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { window: new EventTarget() });
const { emit, on } = await import('./events.ts');

test('mount-all reaches every section that subscribes after it was emitted', () => {
  emit('mount-all');
  const mounted: string[] = [];
  on('mount-all', () => mounted.push('resume'));
  on('mount-all', () => mounted.push('projects'));
  assert.deepEqual(mounted, ['resume', 'projects']);
});

test('a sticky request is replayed once, to the next subscriber only', () => {
  emit('open-project', { id: 3 });
  const opened: number[] = [];
  on('open-project', ({ id }) => opened.push(id));
  on('open-project', ({ id }) => opened.push(id * 100));
  assert.deepEqual(opened, [3]);
});
