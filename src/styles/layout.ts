import { css } from '@emotion/react';

/** Shared horizontal padding + max-width container used by every section. */
export const sectionContainer = css`
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  padding-left: max(var(--section-padding-x), env(safe-area-inset-left, 0px));
  padding-right: max(var(--section-padding-x), env(safe-area-inset-right, 0px));
`;

/** Standard section with vertical rhythm — asymmetric padding avoids double gaps between sections. */
export const sectionCentered = css`
  ${sectionContainer};
  display: flex;
  flex-direction: column;
  gap: var(--section-inner-gap);
  padding-top: var(--section-padding-top);
  padding-bottom: var(--section-padding-bottom);
  position: relative;
`;

/** Responsive heading scale */
export const headingHero = css`
  font-family: var(--font-display);
  font-size: var(--text-hero);
  font-weight: 800;
  font-stretch: 125%;
  line-height: 0.82;
  letter-spacing: -0.055em;
`;

export const headingSection = css`
  font-family: var(--font-display);
  font-size: var(--text-h1);
  font-weight: 700;
  font-stretch: 122%;
  letter-spacing: -0.04em;
  line-height: 0.98;
`;

export const bodyText = css`
  font-size: var(--text-body);
  line-height: 1.65;
`;
