// See https://svelte.dev/docs/kit/types#app.d.ts for information about these interfaces
import type PocketBase from 'pocketbase';
import type { AuthRecord } from 'pocketbase';
import type { Design } from '$lib/designs';

declare global {
	namespace App {
		interface Locals {
			pb: PocketBase;
			user: AuthRecord;
			/** design the page is rendered in (src/lib/designs.ts), set by the layout loads */
			design: Design;
			/** dev-only forced design, see src/lib/server/design.ts */
			designOverride: Design | null;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
