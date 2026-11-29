/**
 * Splitting a quest's reward between everyone who did it together.
 *
 * Shares are kept in hundredths of a point (integers), so moving points from
 * one member to another never drifts: the shares always add up to exactly
 * the reward.
 */

/** Points -> hundredths of a point. */
export function toCents(points: number): number {
	return Math.round(points * 100);
}

/** Hundredths of a point -> points. */
export function fromCents(cents: number): number {
	return cents / 100;
}

/**
 * Splits `total` hundredths as evenly as possible between `count` members;
 * the leftover hundredths go to the first ones (1 pt for 3: 34, 33, 33).
 */
export function equalSplit(total: number, count: number): number[] {
	if (count <= 0) return [];
	const base = Math.floor(total / count);
	const extra = total - base * count;
	return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Rescales shares to a new total, keeping their proportions (largest
 * remainder rounding, so the result still adds up to exactly `total`).
 * Shares that are all zero are split evenly instead.
 */
export function rescaleSplit(shares: number[], total: number): number[] {
	const current = shares.reduce((sum, s) => sum + s, 0);
	if (current <= 0) return equalSplit(total, shares.length);

	const exact = shares.map((s) => (s * total) / current);
	const result = exact.map(Math.floor);
	let leftover = total - result.reduce((sum, s) => sum + s, 0);
	const byRemainder = exact
		.map((value, i) => ({ i, remainder: value - Math.floor(value) }))
		.sort((a, b) => b.remainder - a.remainder || a.i - b.i);
	for (const { i } of byRemainder) {
		if (leftover <= 0) break;
		result[i] += 1;
		leftover -= 1;
	}
	return result;
}

/** Step of the +/- buttons, in hundredths: half a point, or a whole one for big rewards. */
export function splitStep(total: number): number {
	return total >= 1000 ? 100 : 50;
}

/**
 * Gives member `index` one step more (`direction` 1) or less (-1), taken from
 * / handed to the others, so the total never changes. The member snaps to the
 * step grid (0.33 -> 0.5 or 0), which keeps the numbers round.
 *
 * - more: taken from whoever else has the most points (then the next one if
 *   that wasn't enough)
 * - less: handed to whoever else has the fewest points
 */
export function shiftShare(shares: number[], index: number, direction: 1 | -1): number[] {
	const result = [...shares];
	if (index < 0 || index >= result.length || result.length < 2) return result;

	const total = result.reduce((sum, s) => sum + s, 0);
	const step = splitStep(total);
	const own = result[index];
	const others = result.map((_, i) => i).filter((i) => i !== index);

	if (direction === 1) {
		const target = Math.min(total, (Math.floor(own / step) + 1) * step);
		let needed = target - own;
		// richest first; on a tie, the one listed last gives first
		const donors = [...others].sort((a, b) => result[b] - result[a] || b - a);
		for (const donor of donors) {
			if (needed <= 0) break;
			const taken = Math.min(needed, result[donor]);
			result[donor] -= taken;
			result[index] += taken;
			needed -= taken;
		}
	} else {
		const target = Math.max(0, (Math.ceil(own / step) - 1) * step);
		const given = own - target;
		if (given <= 0) return result;
		// poorest first; on a tie, the one listed first receives
		const recipient = [...others].sort((a, b) => result[a] - result[b] || a - b)[0];
		result[index] -= given;
		result[recipient] += given;
	}
	return result;
}

/** Whether shares are what equalSplit would give (i.e. nothing was customised). */
export function isEqualSplit(shares: number[]): boolean {
	const total = shares.reduce((sum, s) => sum + s, 0);
	const even = equalSplit(total, shares.length);
	return shares.every((s, i) => s === even[i]);
}

/**
 * Server-side check of a split sent by the completion dialog: one
 * non-negative share per member, adding up to the reward. Returns the shares
 * in points, or null when they don't add up.
 */
export function parseSplit(raw: string[], memberCount: number, total: number): number[] | null {
	if (raw.length !== memberCount) return null;
	const cents = raw.map((value) => (value.trim() === '' ? NaN : toCents(Number(value))));
	if (cents.some((c) => !Number.isFinite(c) || c < 0)) return null;
	if (cents.reduce((sum, c) => sum + c, 0) !== toCents(total)) return null;
	return cents.map(fromCents);
}
