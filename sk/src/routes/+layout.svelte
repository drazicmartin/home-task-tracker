<script lang="ts">
	import '@fontsource/lilita-one';
	import '@fontsource-variable/nunito';
	import '$lib/designs/fonts';
	import { page } from '$app/state';
	import { Toaster } from 'svelte-sonner';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { designPreview } from '$lib/designPreview.svelte';
	import { DESIGN_META, householdDesign } from '$lib/designs';

	let { children } = $props();

	// The server already rendered <html data-design> (hooks.server.ts); this
	// keeps it in sync on client-side navigation (switching household, saving
	// a new design) and while a design is being previewed in the settings.
	const design = $derived(designPreview.design ?? householdDesign(page.data.design));
	const meta = $derived(DESIGN_META[design]);

	$effect(() => {
		const root = document.documentElement;
		root.dataset.design = design;
		root.style.colorScheme = meta.scheme;
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', meta.themeColor);
		document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', meta.scheme);
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<Toaster richColors theme={meta.scheme} position="top-center" />

{@render children()}
