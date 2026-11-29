<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { DESIGN_META, DESIGNS, type Design } from '$lib/designs';
	import { DESIGN_DESCRIPTIONS, DESIGN_LABELS } from '$lib/designUi';
	import '$lib/designs/pickerFonts';
	import { DESIGN_STYLESHEETS } from '$lib/designs/stylesheets';

	/**
	 * Radio cards to pick a household design. Each card is a small swatch of
	 * the design (its background, a panel, its title font and button), drawn
	 * from the DESIGN_META preview colours rather than the design's real
	 * stylesheet, so all of them can sit side by side whatever the page
	 * itself is wearing. Trying one on for the whole app is up to the parent
	 * (see designPreview).
	 */
	let {
		value = $bindable('arcade'),
		name = 'design',
		disabled = false
	}: { value?: Design; name?: string; disabled?: boolean } = $props();
</script>

<!-- fetch every design's stylesheet in the background, so trying one on is instant -->
<svelte:head>
	{#each DESIGNS as design (design)}
		{#if DESIGN_STYLESHEETS[design]}<link rel="prefetch" as="style" href={DESIGN_STYLESHEETS[design]} />{/if}
	{/each}
</svelte:head>

<div class="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
	{#each DESIGNS as design (design)}
		{@const p = DESIGN_META[design].preview}
		<label
			class="design-card panel-inset flex cursor-pointer flex-col gap-2 p-2 has-checked:border-gold-400 has-checked:bg-gold-500/10 has-disabled:cursor-not-allowed has-disabled:opacity-60"
		>
			<input type="radio" {name} value={design} bind:group={value} {disabled} class="peer sr-only" />
			<span
				class="swatch peer-focus-visible:ring-2 peer-focus-visible:ring-gold-300"
				style="--bg: {p.background}; --surface: {p.surface}; --ink: {p.ink}; --accent: {p.accent}; --on-accent: {p.onAccent}; --accent2: {p.accent2}; --font: {p.font}; --radius: {p.radius}"
				aria-hidden="true"
			>
				<span class="swatch-panel">
					<span class="swatch-title">Aa</span>
					<span class="swatch-lines"><span></span><span></span></span>
				</span>
				<span class="swatch-row">
					<span class="swatch-button">{DESIGN_LABELS[design]()}</span>
					<span class="swatch-dot"></span>
				</span>
			</span>
			<span class="flex min-w-0 flex-col gap-0.5 px-1 pb-1">
				<span class="flex items-start justify-between gap-2">
					<span class="font-display text-[1.05rem] leading-tight text-ink">{DESIGN_LABELS[design]()}</span>
					{#if value === design}
						<span class="grid size-5 shrink-0 place-items-center rounded-md bg-gold-400 text-gold-900" aria-hidden="true">
							<Check class="size-3.5" strokeWidth={4} />
						</span>
					{/if}
				</span>
				<span class="text-xs leading-snug font-semibold text-night-200">{DESIGN_DESCRIPTIONS[design]()}</span>
			</span>
		</label>
	{/each}
</div>

<style>
	.swatch {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		padding: 0.6rem;
		border-radius: 0.7rem;
		background: var(--bg);
		/* a fixed hairline so light and dark swatches both read as tiles */
		box-shadow: inset 0 0 0 1px rgb(127 127 127 / 0.35);
		overflow: hidden;
	}
	.swatch-panel {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.45rem 0.6rem;
		border-radius: min(var(--radius), 0.6rem);
		background: var(--surface);
		box-shadow: 0 0 0 1px color-mix(in srgb, var(--ink) 18%, transparent);
	}
	.swatch-title {
		font-family: var(--font);
		font-size: 1.5rem;
		line-height: 1;
		color: var(--ink);
	}
	.swatch-lines {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.3rem;
	}
	.swatch-lines span {
		height: 0.3rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--ink) 35%, transparent);
	}
	.swatch-lines span:last-child {
		width: 60%;
		background: var(--accent2);
	}
	.swatch-row {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	.swatch-button {
		flex: 1;
		overflow: hidden;
		padding: 0.35rem 0.6rem;
		border-radius: var(--radius);
		background: var(--accent);
		color: var(--on-accent);
		font-family: var(--font);
		/* some display fonts are very wide (Cinzel, Orbitron) */
		font-size: 0.72rem;
		line-height: 1.1;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.swatch-dot {
		width: 1.4rem;
		height: 1.4rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--accent2);
		box-shadow: inset 0 0 0 2px var(--surface);
	}
</style>
