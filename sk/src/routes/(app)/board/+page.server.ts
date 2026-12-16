import { fail } from '@sveltejs/kit';
import { formatPoints } from '$lib/game';
import * as m from '$lib/paraglide/messages.js';
import { getOrderedTasksWithScores } from '$lib/scoring';
import { equalSplit, fromCents, parseSplit, toCents } from '$lib/split';
import { householdKind } from '$lib/householdKinds';
import { BOARD_FOLDS_COOKIE, parseFolds } from '$lib/boardFolds';
import { cycleStartDay, dailyGoal } from '$lib/dailyGoal';
import { buildTimelineEvents, getTimelineRecords, householdTimelineDays, type TimelineRecord } from '$lib/timeline';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent, cookies }) => {
	const { activeHousehold } = await parent();
	const folded = parseFolds(cookies.get(BOARD_FOLDS_COOKIE));
	if (!activeHousehold) {
		return {
			tasks: [],
			members: [],
			timeline: [],
			timelineDays: householdTimelineDays(null),
			goal: null,
			cyclePoints: {},
			recentPoints: [],
			folded
		};
	}

	const timelineDays = householdTimelineDays(activeHousehold);
	const tasksPromise = getOrderedTasksWithScores(locals.pb, activeHousehold.id);
	const [tasks, memberships, timelineRecords, cycleRows] = await Promise.all([
		tasksPromise,
		locals.pb.collection('household_members').getFullList({
			filter: locals.pb.filter('household = {:h}', { h: activeHousehold.id }),
			expand: 'user',
			sort: 'created'
		}),
		// the timeline is a nice-to-have: never let it break the board
		getTimelineRecords(locals.pb, activeHousehold.id, timelineDays).catch((): TimelineRecord[] => []),
		// points per member per day over the daily goal's cycle, which depends
		// on the quests: chained on them, alongside the other requests
		tasksPromise
			.then((tasks) => {
				const cycleDays = dailyGoal(tasks, 1)?.cycleDays;
				if (!cycleDays) return [];
				return locals.pb.collection('daily_points').getFullList({
					filter: locals.pb.filter('household = {:h} && day >= {:since}', {
						h: activeHousehold.id,
						since: cycleStartDay(cycleDays)
					}),
					fields: 'user,points'
				});
			})
			// a nice-to-have too: the goal still shows without the progress
			.catch(() => [])
	]);

	const members = memberships
		.map((m) => m.expand?.user)
		.filter((u): u is NonNullable<typeof u> => Boolean(u));

	const userNames = new Map(members.map((u) => [u.id, u.name || u.email]));
	const timeline = buildTimelineEvents(timelineRecords, tasks, userNames, householdKind(activeHousehold));

	const goal = dailyGoal(tasks, members.length);
	const cyclePoints: Record<string, number> = {};
	for (const row of cycleRows) {
		cyclePoints[row.user] = Math.round(((cyclePoints[row.user] ?? 0) + (Number(row.points) || 0)) * 100) / 100;
	}
	// "today" is the viewer's local day, which only the browser knows: send
	// the last two days of completions and let the page add up today's
	const recentSince = Date.now() - 2 * 24 * 60 * 60 * 1000;
	const recentPoints = timelineRecords
		.filter((r) => Date.parse(r.created) >= recentSince)
		.map((r) => ({ user: r.user, score: r.score, at: r.created }));

	return { tasks, members, timeline, timelineDays, goal, cyclePoints, recentPoints, folded };
};

export const actions: Actions = {
	task_done: async ({ request, locals, cookies }) => {
		const householdId = cookies.get('active_household');
		const form = await request.formData();
		const taskId = String(form.get('task_id') ?? '');
		const score = parseFloat(String(form.get('score') ?? '0'));
		const userIds = form.getAll('user_ids').map(String);
		const memberNames = form.getAll('user_names').map(String);
		// each member's part of the reward, in the same order as user_ids
		const userScores = form.getAll('user_scores').map(String);

		if (!householdId) {
			return fail(400, { success: false, message: m.board_error_no_household() });
		}
		if (userIds.length === 0) {
			return fail(400, { success: false, message: m.board_error_no_member() });
		}
		if (!Number.isFinite(score) || score < 0 || new Set(userIds).size !== userIds.length) {
			return fail(400, { success: false, message: m.board_error_split() });
		}

		// no split sent (older page still open): even split, as before
		const scores =
			userScores.length > 0
				? parseSplit(userScores, userIds.length, score)
				: equalSplit(toCents(score), userIds.length).map(fromCents);
		if (!scores) {
			return fail(400, { success: false, message: m.board_error_split() });
		}

		try {
			await Promise.all(
				userIds.map((userId, i) =>
					locals.pb.collection('records').create({
						task: taskId,
						user: userId,
						household: householdId,
						score: scores[i]
					})
				)
			);
		} catch {
			return fail(400, { success: false, message: m.board_error_save() });
		}

		const details = userIds
			.map((_, i) => `${memberNames[i] ?? ''} +${formatPoints(scores[i])}`.trim())
			.join(', ');
		return { success: true, message: m.board_done_toast({ details }) };
	},

	// "Skip this round": restarts the quest's timer without awarding points.
	task_skip: async ({ request, locals }) => {
		const form = await request.formData();
		const taskId = String(form.get('task_id') ?? '');
		if (!taskId) {
			return fail(400, { success: false, message: 'Quête introuvable.' });
		}

		try {
			const task = await locals.pb.collection('tasks').getOne(taskId, { fields: 'skipped_at' });
			await locals.pb.collection('tasks').update(taskId, { skipped_at: new Date().toISOString() });
			// the previous value lets the client offer an "undo"
			return { success: true, skipped: { taskId, previous: String(task.skipped_at ?? '') } };
		} catch {
			return fail(400, { success: false, message: 'Impossible de passer la quête, réessayez.' });
		}
	},

	// Undo of task_skip: puts back the skipped_at the quest had before.
	task_unskip: async ({ request, locals }) => {
		const form = await request.formData();
		const taskId = String(form.get('task_id') ?? '');
		const previous = String(form.get('previous') ?? '');
		if (!taskId || (previous && Number.isNaN(Date.parse(previous)))) {
			return fail(400, { success: false, message: 'Requête invalide.' });
		}

		try {
			await locals.pb.collection('tasks').update(taskId, { skipped_at: previous });
		} catch {
			return fail(400, { success: false, message: "Impossible d'annuler, réessayez." });
		}
		return { success: true };
	}
};
