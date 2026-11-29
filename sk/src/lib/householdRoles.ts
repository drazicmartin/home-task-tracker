/**
 * Who may manage a household. The owner (households.owner) can do
 * everything; admins (households.admins, granted by the owner) can do the
 * same in the settings — rename, type, design, timeline, meal slots, remove
 * members — except granting/revoking admin rights, handing over ownership
 * and deleting the household. These helpers only drive the UI: the real
 * checks are the PocketBase API rules
 * (pb/pb_migrations/0020_alter_households_add_admins.js).
 */
export type HouseholdLike = { owner?: unknown; admins?: unknown; [field: string]: unknown } | null | undefined;

/** User ids of the household's admins (never includes the owner's role, only the explicit grants). */
export function householdAdmins(household: HouseholdLike): string[] {
	const admins = household?.admins;
	return Array.isArray(admins) ? admins.filter((id): id is string => typeof id === 'string') : [];
}

export function isHouseholdOwner(household: HouseholdLike, userId: string | undefined): boolean {
	return Boolean(userId) && household?.owner === userId;
}

/** An admin granted by the owner (false for the owner themself). */
export function isHouseholdAdmin(household: HouseholdLike, userId: string | undefined): boolean {
	return Boolean(userId) && !isHouseholdOwner(household, userId) && householdAdmins(household).includes(userId!);
}

/** Owner or admin: may change the household's settings and remove members. */
export function canManageHousehold(household: HouseholdLike, userId: string | undefined): boolean {
	return isHouseholdOwner(household, userId) || isHouseholdAdmin(household, userId);
}
