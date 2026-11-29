/**
 * One stylesheet per alternative design (each with its own fonts), loaded
 * only while that design is active: the root layout puts the active one's
 * <link> in <head>, server-rendered, so the first paint is already right.
 * The default "arcade" design is the base styling in src/routes/layout.css
 * and needs nothing extra.
 */
import type { Design } from '$lib/designs';
import candy from './candy.css?url';
import comic from './comic.css?url';
import cottage from './cottage.css?url';
import enchanted from './enchanted.css?url';
import industrial from './industrial.css?url';
import luxury from './luxury.css?url';
import minimal from './minimal.css?url';
import starship from './starship.css?url';
import terminal from './terminal.css?url';
import zen from './zen.css?url';

export const DESIGN_STYLESHEETS: Record<Design, string | null> = {
	arcade: null,
	minimal,
	luxury,
	industrial,
	enchanted,
	terminal,
	cottage,
	starship,
	candy,
	comic,
	zen
};
