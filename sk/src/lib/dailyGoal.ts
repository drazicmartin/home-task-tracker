import { unitToSeconds } from '$lib/scoring';

/**
 * The household's "daily goal": how many points each member should score per
 * day so that, over one cycle, every recurring quest gets done as often as
 * its recurrence asks for.
 *
 * A quest worth `score` points done `frequency` times per `unit` is worth
 * score × frequency points per unit, i.e. score × frequency / unitDays points
 * per day. Summed over every recurring quest, that's the points the household
 * has to earn per day to keep up; split evenly, it's each member's share.
 *
 * The cycle is the longest recurrence of the board (a week when the slowest
 * quest is weekly, a month when one is monthly...): over that many days every
 * quest comes up a whole number of times, so the cycle total is what
 * "everything planned, done" adds up to. On-demand quests have no recurrence
 * and aren't part of the plan.
 */

const DAY_SECONDS = 24 * 60 * 60;

export type PlannedQuest = { score: number; frequency: number; unit: string; onDemand: boolean };

export type DailyGoal = {
	/** points the whole household has to earn per day */
	householdDaily: number;
	/** each member's share of it */
	perMemberDaily: number;
	/** length of one cycle, in whole days (at least 1) */
	cycleDays: number;
	/** points each member has to earn over a cycle */
	perMemberCycle: number;
	/** points the household earns over a cycle when every planned quest is done */
	householdCycle: number;
	/** recurring quests taken into account */
	questCount: number;
};

/**
 * Goals are rounded up to one decimal: reaching the rounded goal still covers
 * the plan, and "11" reads better than "10.99". The small epsilon keeps an
 * exact 2 (stored as 2.0000000001) from becoming 2.1.
 */
const ceil1 = (n: number) => Math.ceil(n * 10 - 1e-6) / 10;

/** null when nothing is planned (no recurring quest worth points, or nobody to share it). */
export function dailyGoal(quests: PlannedQuest[], memberCount: number): DailyGoal | null {
	let householdDaily = 0;
	let longestDays = 0;
	let questCount = 0;

	for (const quest of quests) {
		const score = Number(quest.score);
		const frequency = Number(quest.frequency);
		if (quest.onDemand || !(score > 0) || !(frequency > 0)) continue;
		const unitDays = unitToSeconds(quest.unit) / DAY_SECONDS;
		householdDaily += (score * frequency) / unitDays;
		// less than once per unit ("0.5× per week") spreads over several units
		longestDays = Math.max(longestDays, unitDays, unitDays / frequency);
		questCount += 1;
	}

	if (questCount === 0 || memberCount <= 0) return null;

	const cycleDays = Math.max(1, Math.round(longestDays));
	const householdCycle = householdDaily * cycleDays;
	return {
		householdDaily: ceil1(householdDaily),
		perMemberDaily: ceil1(householdDaily / memberCount),
		cycleDays,
		perMemberCycle: ceil1(householdCycle / memberCount),
		householdCycle: ceil1(householdCycle),
		questCount
	};
}

/** First UTC day ('YYYY-MM-DD') of the rolling cycle that ends today. */
export function cycleStartDay(cycleDays: number, now = Date.now()): string {
	return new Date(now - (cycleDays - 1) * DAY_SECONDS * 1000).toISOString().slice(0, 10);
}
