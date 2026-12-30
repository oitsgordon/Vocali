/**
 * Remembers how far each screen was scrolled, so going back lands where the
 * person left off. Vocali's back buttons open the previous screen as a new
 * page, which would otherwise always start at the top.
 */
const positions = new Map<string, number>();
let backTo: string | null = null;

function pathOf(href: string) {
  return href.split(/[?#]/)[0];
}

export function rememberScroll(path: string, y: number) {
  positions.set(path, y);
}

/** Call just before navigating back to a screen. */
export function markBackTo(href: string) {
  backTo = pathOf(href);
}

/** Where to scroll after arriving at a screen, or null for a normal visit. */
export function takeScrollFor(path: string) {
  const isBack = backTo === path;
  backTo = null;
  return isBack ? positions.get(path) ?? 0 : null;
}
