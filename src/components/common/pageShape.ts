/** What the loading placeholder for a route should look like */
export interface PageShape {
  back?: boolean;
  tabs?: boolean;
  filter?: boolean;
}

const TRAIN_LISTS = ['/routines', '/templates', '/exercises', '/progressions'];

export function pageShape(pathname: string): PageShape {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (TRAIN_LISTS.includes(path)) return { tabs: true, filter: true };
  if (path === '/history') return { tabs: true, filter: true };
  if (path === '/analytics') return { tabs: true };
  if (path === '/' || path === '/running' || path === '/workout') return {};
  // Everything else is a detail screen with a back link: /settings, /running/timer, /x/:id…
  return { back: true };
}
