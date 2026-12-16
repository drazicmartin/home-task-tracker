/**
 * Which of the board's top panels (daily goal, timeline) are folded down to
 * their title row. Kept in a cookie rather than localStorage so the server
 * already renders them folded: no jump once the page hydrates. Per device,
 * like the rest of the board's view settings.
 */
export const BOARD_FOLDS_COOKIE = 'board_folded';

export const BOARD_PANELS = ['goal', 'timeline'] as const;
export type BoardPanel = (typeof BOARD_PANELS)[number];

/** The folded panels named in the cookie value ("goal,timeline"), unknown names ignored. */
export function parseFolds(value: string | undefined | null): BoardPanel[] {
	if (!value) return [];
	const names = value.split(',');
	return BOARD_PANELS.filter((panel) => names.includes(panel));
}

/** Browser only: remembers a panel as folded or not. */
export function saveFold(panel: BoardPanel, folded: boolean) {
	const current = document.cookie
		.split('; ')
		.find((c) => c.startsWith(`${BOARD_FOLDS_COOKIE}=`))
		?.slice(BOARD_FOLDS_COOKIE.length + 1);
	const folds = new Set(parseFolds(current ? decodeURIComponent(current) : ''));
	if (folded) folds.add(panel);
	else folds.delete(panel);
	const value = encodeURIComponent([...folds].join(','));
	document.cookie = `${BOARD_FOLDS_COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
