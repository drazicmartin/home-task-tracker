/** Translated names and blurbs of the household designs (src/lib/designs.ts). */
import * as m from '$lib/paraglide/messages.js';
import type { Design } from '$lib/designs';

export const DESIGN_LABELS: Record<Design, () => string> = {
	arcade: m.design_arcade,
	minimal: m.design_minimal,
	luxury: m.design_luxury,
	industrial: m.design_industrial,
	enchanted: m.design_enchanted,
	terminal: m.design_terminal,
	cottage: m.design_cottage,
	starship: m.design_starship,
	candy: m.design_candy,
	comic: m.design_comic,
	zen: m.design_zen
};

export const DESIGN_DESCRIPTIONS: Record<Design, () => string> = {
	arcade: m.design_arcade_desc,
	minimal: m.design_minimal_desc,
	luxury: m.design_luxury_desc,
	industrial: m.design_industrial_desc,
	enchanted: m.design_enchanted_desc,
	terminal: m.design_terminal_desc,
	cottage: m.design_cottage_desc,
	starship: m.design_starship_desc,
	candy: m.design_candy_desc,
	comic: m.design_comic_desc,
	zen: m.design_zen_desc
};
