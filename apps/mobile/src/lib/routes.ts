import type { Href } from 'expo-router';

import { openWeb } from './web';

/**
 * Maps a web path stored by the backend (bookmark snapshots, notification
 * targets) to the matching app screen. Paths the app has no screen for yet
 * return null and are opened on the website instead.
 */
export function appHrefFromWebPath(path: string): Href | null {
  const [pathname] = path.split(/[?#]/);
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const [section, first, second] = parts;

  // Creation and edit pages (e.g. the "job contact bounced" notification links
  // to /jobs/<slug>/edit): the app has these screens, and the in-app browser
  // would not be signed in.
  if (section === 'jobs' && first === 'new' && parts.length === 2) return '/jobs/new';
  if (section === 'listing' && first === 'new' && parts.length === 2) return '/listings/new';
  if (section === 'providers' && first === 'new' && parts.length === 2) return '/providers/new';
  if (section === 'jobs' && first && second === 'edit' && parts.length === 3) {
    return { pathname: '/jobs/[slug]/edit', params: { slug: first } };
  }
  if (section === 'listing' && first && second === 'edit' && parts.length === 3) {
    return { pathname: '/listings/[slug]/edit', params: { slug: first } };
  }
  if (section === 'providers' && first && second === 'edit' && parts.length === 3) {
    return { pathname: '/providers/edit/[slug]', params: { slug: first } };
  }

  if (section === 'jobs' && first && parts.length === 2) {
    return { pathname: '/jobs/[slug]', params: { slug: first } };
  }
  if (section === 'listing' && first && parts.length === 2) {
    return { pathname: '/listings/[slug]', params: { slug: first } };
  }
  if (section === 'communities' && first && first !== 'explore') {
    return second
      ? { pathname: '/posts/[slug]', params: { slug: second } }
      : { pathname: '/communities/[community]', params: { community: first } };
  }
  if (section === 'communities' && !first) return '/communities';
  if (section === 'posts' && first) return { pathname: '/posts/[slug]', params: { slug: first } };
  if (section === 'hl' && first) {
    return { pathname: '/profiles/[slug]', params: { slug: first } };
  }
  if (section === 'providers' && first && parts.length === 2) {
    return { pathname: '/providers/[slug]', params: { slug: first } };
  }
  if (section === 'providers') return '/providers';
  return null;
}

/** Navigates to the app screen for a web path, falling back to the website. */
export function openWebPath(router: { push: (href: Href) => void }, path: string) {
  const href = appHrefFromWebPath(path);
  if (href) router.push(href);
  else openWeb(path);
}
