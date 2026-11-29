import type PocketBase from 'pocketbase';
import { ClientResponseError } from 'pocketbase';
import type { MealSlot } from '$lib/meals';

/**
 * Puts a meal on the plan for one (day, slot), replacing whatever was there,
 * with its optional specification for that day (`note`, "" for none).
 * meal_plan has a unique (household, day, slot) index, so if a concurrent
 * request created the row in between, the create fails and we update it.
 */
export async function setPlannedMeal(
	pb: PocketBase,
	householdId: string,
	day: string,
	slot: MealSlot,
	mealId: string,
	note = ''
): Promise<void> {
	const plan = pb.collection('meal_plan');
	const filter = pb.filter('household = {:h} && day = {:d} && slot = {:s}', { h: householdId, d: day, s: slot });
	const find = () => plan.getFirstListItem(filter, { fields: 'id' }).catch(() => null);

	const existing = await find();
	if (existing) {
		await plan.update(existing.id, { meal: mealId, note });
		return;
	}
	try {
		await plan.create({ household: householdId, day, slot, meal: mealId, note });
	} catch (err) {
		const raced = err instanceof ClientResponseError && err.status === 400 ? await find() : null;
		if (!raced) throw err;
		await plan.update(raced.id, { meal: mealId, note });
	}
}

export type MoveResult = { moved: string; swapped: string | null };

/**
 * Moves the dish planned on (fromDay, fromSlot) to (toDay, toSlot), with its
 * note. If a dish is already planned there, the two dishes swap places. Returns the ids of
 * the dish that moved and of the one it swapped with (null if the target was
 * free). Throws if nothing is planned on the source slot.
 */
export async function movePlannedMeal(
	pb: PocketBase,
	householdId: string,
	from: { day: string; slot: MealSlot },
	to: { day: string; slot: MealSlot }
): Promise<MoveResult> {
	const plan = pb.collection('meal_plan');
	const find = ({ day, slot }: { day: string; slot: MealSlot }) =>
		plan
			.getFirstListItem(pb.filter('household = {:h} && day = {:d} && slot = {:s}', { h: householdId, d: day, s: slot }), {
				fields: 'id,meal,note'
			})
			.catch(() => null);

	const [source, target] = await Promise.all([find(from), find(to)]);
	if (!source) throw new Error('nothing planned on the source slot');
	const sourceMeal = String(source.meal);

	if (!target) {
		// the (household, day, slot) unique index rejects this if someone filled the target meanwhile
		await plan.update(source.id, { day: to.day, slot: to.slot });
		return { moved: sourceMeal, swapped: null };
	}

	const targetMeal = String(target.meal);
	const sourceNote = String(source.note ?? '');
	const targetNote = String(target.note ?? '');
	if (targetMeal === sourceMeal && targetNote === sourceNote) return { moved: sourceMeal, swapped: targetMeal };

	// Only the dishes (with their notes) change hands: both rows keep their
	// (day, slot), so the unique index never trips.
	await plan.update(target.id, { meal: sourceMeal, note: sourceNote });
	try {
		await plan.update(source.id, { meal: targetMeal, note: targetNote });
	} catch (err) {
		// put the target back so the dish isn't on the menu twice
		await plan.update(target.id, { meal: targetMeal, note: targetNote }).catch(() => {});
		throw err;
	}
	return { moved: sourceMeal, swapped: targetMeal };
}
