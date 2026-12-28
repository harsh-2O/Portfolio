/** Scroll facts shared by every scene part, written once at the start of each frame. */
export const scrollState = {
  y: 0,
  viewport: 1,
  /** Smoothed scroll speed in viewports per second. */
  speed: 0,
  atEnd: false,
  /** False until a mouse has moved, so nothing reacts to a pointer that is not there. */
  pointerActive: false,
  /** Current plug blend per cable. */
  tail: new Float32Array(0),
};
