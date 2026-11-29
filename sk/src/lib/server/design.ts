import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { isDesign, type Design } from '$lib/designs';

/**
 * Remembers the active household's design, so the logged-out screens (login,
 * signup, invite) keep wearing it — a purely cosmetic, non-sensitive value.
 */
export const DESIGN_COOKIE = 'design';

/**
 * Development only: forces every page into one design (`dev_design` cookie),
 * whatever the household's own setting is. Used to screenshot designs side
 * by side without changing any household.
 */
const DEV_DESIGN_COOKIE = 'dev_design';

export function devDesignOverride(cookies: Cookies): Design | null {
	if (!dev) return null;
	const value = cookies.get(DEV_DESIGN_COOKIE);
	return isDesign(value) ? value : null;
}

export function rememberedDesign(cookies: Cookies): Design | null {
	const value = cookies.get(DESIGN_COOKIE);
	return isDesign(value) ? value : null;
}

export function rememberDesign(cookies: Cookies, design: Design): void {
	if (cookies.get(DESIGN_COOKIE) === design) return;
	cookies.set(DESIGN_COOKIE, design, { path: '/', maxAge: 60 * 60 * 24 * 365, httpOnly: false });
}
