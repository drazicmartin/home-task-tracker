/**
 * Household designs: the visual theme the whole app wears while a household
 * is the active one. Picked by the owner (or an admin) in the household settings and
 * stored on households.design (pb/pb_migrations/0019_alter_households_add_design.js);
 * an empty / unknown value means "arcade", the original mobile-game look.
 *
 * A design is pure CSS: the server renders `<html data-design="...">`
 * (src/hooks.server.ts) and each design's stylesheet in src/lib/designs/
 * re-skins the shared tokens and component classes under
 * `[data-design='<id>']`. The metadata below is only what JS needs: the
 * browser chrome colour, light/dark scheme (form controls, toasts) and the
 * swatches shown on the picker cards.
 */

export const DESIGNS = [
	'arcade',
	'minimal',
	'luxury',
	'industrial',
	'enchanted',
	'terminal',
	'cottage',
	'starship',
	'candy',
	'comic',
	'zen'
] as const;

export type Design = (typeof DESIGNS)[number];

export const DEFAULT_DESIGN: Design = 'arcade';

export function isDesign(value: unknown): value is Design {
	return typeof value === 'string' && (DESIGNS as readonly string[]).includes(value);
}

/** The design of a household record (or a raw value), falling back to the default. */
export function householdDesign(value: unknown): Design {
	if (value && typeof value === 'object' && 'design' in value) value = value.design;
	return isDesign(value) ? value : DEFAULT_DESIGN;
}

export type DesignMeta = {
	/** light or dark UI: native form controls, scrollbars, toasts */
	scheme: 'light' | 'dark';
	/** <meta name="theme-color">: the browser / installed-app status bar */
	themeColor: string;
	/** picker card preview */
	preview: {
		/** page background (any CSS background) */
		background: string;
		/** a panel on that background */
		surface: string;
		/** text on the panel */
		ink: string;
		/** primary button / highlight */
		accent: string;
		/** text on the accent */
		onAccent: string;
		/** a second highlight */
		accent2: string;
		/** display font family, as used by the design */
		font: string;
		/** border radius of the sample button */
		radius: string;
	};
};

export const DESIGN_META: Record<Design, DesignMeta> = {
	arcade: {
		scheme: 'dark',
		themeColor: '#150f33',
		preview: {
			background: 'linear-gradient(180deg, #2f2568, #0b0720)',
			surface: '#2f2568',
			ink: '#ffffff',
			accent: '#ffcd38',
			onAccent: '#3d1f00',
			accent2: '#f472b6',
			font: "'Lilita One', sans-serif",
			radius: '0.8rem'
		}
	},
	minimal: {
		scheme: 'light',
		themeColor: '#fafafa',
		preview: {
			background: '#fafafa',
			surface: '#ffffff',
			ink: '#09090b',
			accent: '#18181b',
			onAccent: '#ffffff',
			accent2: '#fbbf24',
			font: "'Inter Variable', sans-serif",
			radius: '0.5rem'
		}
	},
	luxury: {
		scheme: 'dark',
		themeColor: '#0c0b09',
		preview: {
			background: 'linear-gradient(180deg, #1a1712, #0c0b09)',
			surface: '#17140f',
			ink: '#f3ead7',
			accent: '#d8b873',
			onAccent: '#1e1608',
			accent2: '#8a7444',
			font: "'Cormorant Garamond Variable', serif",
			radius: '0'
		}
	},
	industrial: {
		scheme: 'dark',
		themeColor: '#2f2822',
		preview: {
			background: 'linear-gradient(180deg, #3b3129, #1b1612)',
			surface: '#e8dcc0',
			ink: '#20170d',
			accent: '#d6a24a',
			onAccent: '#24170a',
			accent2: '#8c4a2f',
			font: "'Rye', serif",
			radius: '6px'
		}
	},
	enchanted: {
		scheme: 'dark',
		themeColor: '#120b26',
		preview: {
			background: 'radial-gradient(circle at 50% 20%, #3a1f6b, #0d0820 70%)',
			surface: '#1f1440',
			ink: '#f4ecff',
			accent: '#e9c46a',
			onAccent: '#2a1846',
			accent2: '#5eead4',
			font: "'Cinzel Decorative', serif",
			radius: '1rem'
		}
	},
	terminal: {
		scheme: 'dark',
		themeColor: '#050a05',
		preview: {
			background: '#050a05',
			surface: '#081208',
			ink: '#7dff8a',
			accent: '#ffb000',
			onAccent: '#140b00',
			accent2: '#33ff66',
			font: "'VT323', monospace",
			radius: '0'
		}
	},
	cottage: {
		scheme: 'light',
		themeColor: '#f5ecdc',
		preview: {
			background: '#f5ecdc',
			surface: '#fffaf0',
			ink: '#4a3b2c',
			accent: '#c8693f',
			onAccent: '#fffaf0',
			accent2: '#8aa37b',
			font: "'Fraunces Variable', serif",
			radius: '1.25rem'
		}
	},
	starship: {
		scheme: 'dark',
		themeColor: '#050b18',
		preview: {
			background: 'linear-gradient(180deg, #0a1630, #03070f)',
			surface: '#0b1a33',
			ink: '#e8f8ff',
			accent: '#22d3ee',
			onAccent: '#031321',
			accent2: '#f472b6',
			font: "'Orbitron Variable', sans-serif",
			radius: '0.15rem'
		}
	},
	candy: {
		scheme: 'light',
		themeColor: '#ffe4f1',
		preview: {
			background: 'linear-gradient(180deg, #ffe4f1, #e0f4ff)',
			surface: '#ffffff',
			ink: '#6b3a5b',
			accent: '#ff8cc2',
			onAccent: '#5a1840',
			accent2: '#7dd3c0',
			font: "'Fredoka Variable', sans-serif",
			radius: '999px'
		}
	},
	comic: {
		scheme: 'light',
		themeColor: '#ffe14d',
		preview: {
			background: 'radial-gradient(circle, rgb(232 32 42 / 0.22) 1.6px, transparent 2px) 0 0 / 10px 10px, #ffe14d',
			surface: '#ffffff',
			ink: '#111111',
			accent: '#ffe14d',
			onAccent: '#111111',
			accent2: '#e8202a',
			font: "'Bangers', sans-serif",
			radius: '0.3rem'
		}
	},
	zen: {
		scheme: 'light',
		themeColor: '#f3eee3',
		preview: {
			background: '#f3eee3',
			surface: '#fbf8f1',
			ink: '#24211d',
			accent: '#b8322a',
			onAccent: '#fbf8f1',
			accent2: '#6f7d5c',
			font: "'Shippori Mincho', serif",
			radius: '0.15rem'
		}
	}
};
