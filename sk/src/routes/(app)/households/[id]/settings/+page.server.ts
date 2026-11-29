import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import { nanoid } from 'nanoid';
import { isDesign } from '$lib/designs';
import { isHouseholdKind } from '$lib/householdKinds';
import { canManageHousehold, householdAdmins, isHouseholdOwner, type HouseholdLike } from '$lib/householdRoles';
import { getAdminClient } from '$lib/server/pbAdmin';
import { isTimelineDays } from '$lib/timeline';
import type { Actions, PageServerLoad } from './$types';

const ACTIVE_HOUSEHOLD_COOKIE = 'active_household';

/** After leaving/deleting a household, send the user to another one (or to the create/join screen). */
function exitHousehold(cookies: Cookies, householdId: string): never {
	if (cookies.get(ACTIVE_HOUSEHOLD_COOKIE) === householdId) {
		cookies.delete(ACTIVE_HOUSEHOLD_COOKIE, { path: '/' });
	}
	redirect(303, '/board');
}

/**
 * Who inherits the household when its owner leaves: the longest-standing
 * admin, or else the longest-standing other member. `members` must be sorted
 * by join date. Mirrored in the settings page's leave hint.
 */
function pickSuccessor<T extends { user?: unknown; [field: string]: unknown }>(household: HouseholdLike, members: T[], ownerId: string): T | undefined {
	const admins = householdAdmins(household);
	const others = members.filter((m) => m.user !== ownerId);
	return others.find((m) => admins.includes(String(m.user))) ?? others[0];
}

/** Revokes a (former) member's admin rights. Best effort: a stale grant only matters if they rejoin. */
async function dropAdmin(householdId: string, userId: string): Promise<void> {
	try {
		const admin = await getAdminClient();
		const household = await admin.collection('households').getOne(householdId, { fields: 'admins' });
		if (householdAdmins(household).includes(userId)) {
			await admin.collection('households').update(householdId, { 'admins-': userId });
		}
	} catch {
		// ignore
	}
}

export const load: PageServerLoad = async ({ params, locals }) => {
	let household;
	try {
		household = await locals.pb.collection('households').getOne(params.id);
	} catch {
		error(404, 'Foyer introuvable');
	}

	const members = await locals.pb.collection('household_members').getFullList({
		filter: locals.pb.filter('household = {:id}', { id: params.id }),
		expand: 'user',
		sort: 'created'
	});

	const invites = await locals.pb.collection('invites').getFullList({
		filter: locals.pb.filter('household = {:id}', { id: params.id }),
		sort: '-created'
	});

	return {
		household,
		userId: locals.user!.id,
		isOwner: isHouseholdOwner(household, locals.user!.id),
		canManage: canManageHousehold(household, locals.user!.id),
		admins: householdAdmins(household),
		members: members
			.map((m) => ({ membershipId: m.id, user: m.expand?.user }))
			.filter((m): m is { membershipId: string; user: NonNullable<typeof m.user> } => Boolean(m.user)),
		invites
	};
};

export const actions: Actions = {
	rename: async ({ request, params, locals }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();

		if (!name) {
			return fail(400, { action: 'rename', message: 'Le nom ne peut pas être vide.' });
		}

		try {
			await locals.pb.collection('households').update(params.id, { name });
		} catch {
			return fail(403, { action: 'rename', message: "Impossible de renommer le foyer." });
		}
	},

	changeKind: async ({ request, params, locals }) => {
		const kind = (await request.formData()).get('kind');

		if (!isHouseholdKind(kind)) {
			return fail(400, { action: 'changeKind', message: 'Type de foyer inconnu.' });
		}

		try {
			await locals.pb.collection('households').update(params.id, { kind });
		} catch {
			return fail(403, { action: 'changeKind', message: 'Impossible de changer le type du foyer.' });
		}
	},

	changeDesign: async ({ request, params, locals }) => {
		const design = (await request.formData()).get('design');

		if (!isDesign(design)) {
			return fail(400, { action: 'changeDesign', message: 'Design inconnu.' });
		}

		try {
			await locals.pb.collection('households').update(params.id, { design });
		} catch {
			return fail(403, { action: 'changeDesign', message: 'Impossible de changer le design du foyer.' });
		}
	},

	changeTimelineDays: async ({ request, params, locals }) => {
		const days = Number((await request.formData()).get('timeline_days'));

		if (!isTimelineDays(days)) {
			return fail(400, { action: 'changeTimelineDays', message: 'Durée de frise invalide.' });
		}

		try {
			await locals.pb.collection('households').update(params.id, { timeline_days: days });
		} catch {
			return fail(403, { action: 'changeTimelineDays', message: 'Impossible de changer la durée de la frise.' });
		}
	},

	createInvite: async ({ params, locals }) => {
		try {
			await locals.pb.collection('invites').create({
				household: params.id,
				code: nanoid(10),
				created_by: locals.user!.id,
				uses_count: 0
			});
		} catch {
			return fail(400, { action: 'createInvite', message: "Impossible de créer l'invitation." });
		}
	},

	revokeInvite: async ({ request, locals }) => {
		const form = await request.formData();
		const id = String(form.get('inviteId') ?? '');

		try {
			await locals.pb.collection('invites').delete(id);
		} catch {
			return fail(400, { action: 'revokeInvite', message: "Impossible de révoquer l'invitation." });
		}
	},

	/**
	 * Grant or revoke admin rights. Owner only: the households update rule
	 * refuses any change to `admins` from anyone else.
	 */
	setAdmin: async ({ request, params, locals }) => {
		const form = await request.formData();
		const userId = String(form.get('userId') ?? '');
		const admin = form.get('admin') === 'true';

		let household;
		try {
			household = await locals.pb.collection('households').getOne(params.id);
			// only members can be made admin
			await locals.pb
				.collection('household_members')
				.getFirstListItem(locals.pb.filter('household = {:h} && user = {:u}', { h: params.id, u: userId }));
		} catch {
			return fail(404, { action: 'setAdmin', message: 'Membre introuvable.' });
		}
		if (!isHouseholdOwner(household, locals.user!.id)) {
			return fail(403, { action: 'setAdmin', message: 'Seul le propriétaire peut gérer les administrateurs.' });
		}
		if (userId === household.owner) {
			return fail(400, { action: 'setAdmin', message: 'Le propriétaire a déjà tous les droits.' });
		}

		try {
			await locals.pb.collection('households').update(params.id, { [admin ? 'admins+' : 'admins-']: userId });
		} catch {
			return fail(403, { action: 'setAdmin', message: 'Impossible de modifier les droits de ce membre.' });
		}
	},

	removeMember: async ({ request, params, locals, cookies }) => {
		const form = await request.formData();
		const membershipId = String(form.get('membershipId') ?? '');

		let membership;
		try {
			membership = await locals.pb.collection('household_members').getOne(membershipId);
			await locals.pb.collection('household_members').delete(membershipId);
		} catch {
			return fail(400, { action: 'removeMember', message: 'Impossible de retirer ce membre.' });
		}

		// a removed admin loses their rights, so they don't get them back if
		// they rejoin later (superuser: admins can't edit `admins` themselves)
		await dropAdmin(params.id, membership.user);

		// removing yourself = leaving: this settings page is no longer viewable
		if (membership.user === locals.user!.id) exitHousehold(cookies, params.id);
	},

	/**
	 * Leave the household. A regular member just drops their membership; the
	 * owner hands ownership over first — to the longest-standing admin, or
	 * failing that the longest-standing other member (done with the superuser
	 * client, since nobody may set households.owner to someone else through
	 * the API rules). An owner who is alone has to delete the household
	 * instead. An admin who leaves loses their admin rights.
	 */
	leave: async ({ params, locals, cookies }) => {
		const userId = locals.user!.id;

		let household;
		let members;
		try {
			household = await locals.pb.collection('households').getOne(params.id);
			members = await locals.pb.collection('household_members').getFullList({
				filter: locals.pb.filter('household = {:h}', { h: params.id }),
				sort: 'created'
			});
		} catch {
			return fail(404, { action: 'leave', message: 'Foyer introuvable.' });
		}

		const mine = members.find((m) => m.user === userId);
		if (!mine) return fail(400, { action: 'leave', message: "Vous n'êtes pas membre de ce foyer." });

		try {
			if (household.owner === userId) {
				const successor = pickSuccessor(household, members, userId);
				if (!successor) {
					return fail(400, {
						action: 'leave',
						message: 'Vous êtes seul dans ce foyer : supprimez-le plutôt que de le quitter.'
					});
				}
				const admin = await getAdminClient();
				// the new owner no longer needs an explicit admin grant
				await admin.collection('households').update(params.id, { owner: successor.user, 'admins-': successor.user });
				await admin.collection('household_members').delete(mine.id);
			} else {
				await locals.pb.collection('household_members').delete(mine.id);
				await dropAdmin(params.id, userId);
			}
		} catch {
			return fail(400, { action: 'leave', message: 'Impossible de quitter le foyer, réessayez.' });
		}

		exitHousehold(cookies, params.id);
	},

	/**
	 * Permanently delete the household with all its quests, history, meal
	 * plan, dishes, members and invites. Owner only. History records are
	 * deleted explicitly before the household: records.task is a required,
	 * non-cascading relation, so letting the household cascade remove tasks
	 * first could be refused.
	 */
	deleteHousehold: async ({ request, params, locals, cookies }) => {
		const form = await request.formData();

		let household;
		try {
			household = await locals.pb.collection('households').getOne(params.id);
		} catch {
			return fail(404, { action: 'deleteHousehold', message: 'Foyer introuvable.' });
		}
		if (household.owner !== locals.user!.id) {
			return fail(403, { action: 'deleteHousehold', message: 'Seul le propriétaire peut supprimer le foyer.' });
		}
		if (String(form.get('confirmName') ?? '').trim() !== household.name.trim()) {
			return fail(400, {
				action: 'deleteHousehold',
				message: 'Le nom saisi ne correspond pas au nom du foyer.'
			});
		}

		try {
			const admin = await getAdminClient();
			const byHousehold = admin.filter('household = {:h}', { h: params.id });
			for (const collection of ['records', 'tasks', 'meal_plan', 'meals', 'invites', 'household_members']) {
				const rows = await admin.collection(collection).getFullList({ filter: byHousehold, fields: 'id' });
				for (const row of rows) await admin.collection(collection).delete(row.id);
			}
			await admin.collection('households').delete(params.id);
		} catch {
			return fail(400, { action: 'deleteHousehold', message: 'Impossible de supprimer le foyer, réessayez.' });
		}

		exitHousehold(cookies, params.id);
	}
};
