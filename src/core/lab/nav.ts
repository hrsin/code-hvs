/**
 * The lab menu as data (framework-free): which links exist, which one is current, and the
 * one-line "how you signed in" text. The menu is for the owner only; invited guests get none.
 */
import { LAB_ROOT, type SignInMethod } from './auth';

export type NavIcon =
  'overview' | 'analytics' | 'profiles' | 'hours' | 'ui' | 'embed' | 'agents' | 'ml';
export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  current: boolean;
}

export const LAB_NAV: readonly {
  group: 'Tools' | 'Build';
  items: readonly Omit<NavItem, 'current'>[];
}[] = [
  {
    group: 'Tools',
    items: [
      { href: '/lab', label: 'Overview', icon: 'overview' },
      { href: '/lab/analytics', label: 'Analytics', icon: 'analytics' },
      { href: '/lab/profiles', label: 'Profiles', icon: 'profiles' },
      { href: '/lab/hours', label: 'Hours', icon: 'hours' },
    ],
  },
  {
    group: 'Build',
    items: [
      { href: '/lab/ui', label: 'UI lab', icon: 'ui' },
      { href: '/lab/embed', label: 'Embed template', icon: 'embed' },
      { href: '/lab/agents', label: 'Agents', icon: 'agents' },
      { href: '/lab/ml', label: 'ML', icon: 'ml' },
    ],
  },
];

/** The owner's session opens all of /lab; anything narrower is an invited guest. */
export const isOwnerScope = (scope: readonly string[]): boolean =>
  scope.length === 1 && scope[0] === LAB_ROOT;

export function labNav(pathname: string): { group: string; items: NavItem[] }[] {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return LAB_NAV.map(({ group, items }) => ({
    group,
    items: items.map((item) => ({
      ...item,
      // Overview is /lab itself; a prefix match would light it up on every lab page.
      current:
        item.href === LAB_ROOT
          ? path === LAB_ROOT
          : path === item.href || path.startsWith(`${item.href}/`),
    })),
  }));
}

export function signInLine(via: SignInMethod | undefined): string | null {
  if (via === 'password') return 'Signed in with password';
  if (via === 'google') return 'Signed in with Google';
  return null;
}
