import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user,
		// overridden by the (app) layout with the active household's design
		design: locals.design
	};
};
