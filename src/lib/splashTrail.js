export const SPLASH_SECTION_SELECTOR =
  '#hero, .marquee-seam, #flavors, #inside, #build-pack, #community, #footer';

export const SPLASH_EXCLUDE_SELECTOR = [
  'header',
  'nav',
  '.bubble-tag',
  'a',
  'button',
  'h1',
  'h2',
  'h3',
  'p',
  '.hero__meta-text',
  '.flavor-nav__hint',
  '.flavor-nav__details',
  '.flavor-nav__header',
  '.inside__header',
  '.inside__callout',
  '.build-pack__header',
  '.build-pack__rows',
  '.build-pack__summary-main',
  '.build-pack__presets',
  '.community__header-container',
  '.footer__brand-col',
  '.footer__groups',
  '.footer__meta-row',
].join(', ');

/**
 * Hero stays Kiwi green; all later sections inherit the currently active flavor drop color.
 */
export function getSplashTrailColor({ isHero, activeDropColor, kiwiDropColor }) {
  if (isHero) return kiwiDropColor;
  return activeDropColor || kiwiDropColor;
}

/**
 * Determines whether a pointermove event should accumulate trail distance and emit splashes.
 */
export function shouldEmitSplashTrail({
  isHidden,
  pointerType,
  buttons,
  inSiteSection,
  isExcludedTarget,
}) {
  if (isHidden || pointerType === 'touch') {
    return { allowed: false, resetPos: false };
  }
  if (!inSiteSection) {
    return { allowed: false, resetPos: true };
  }
  if (buttons !== 0 || isExcludedTarget) {
    return { allowed: false, resetPos: false };
  }
  return { allowed: true, resetPos: false };
}
