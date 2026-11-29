import type { Design } from '$lib/designs';

/**
 * A design being tried on from the household settings before it's saved.
 * While set, the root layout shows the whole app in it instead of the
 * household's saved design; the settings page clears it when it's saved or
 * when the user leaves the page.
 */
export const designPreview = $state<{ design: Design | null }>({ design: null });
